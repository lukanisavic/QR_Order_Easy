"use client";
/**
 * F052/F054: zajednička pretplata i stanje porudžbina za sve tabove panela osoblja (živi u layoutu).
 * Lista je u klijentskom stanju: početno sa servera, dalje iz Realtime događaja; pri ponovnom spajanju
 * i pri povratku taba iz pozadine učitava se iznova. Zvuk nove porudžbine (AS-125) i stanje zvuka (AS-128).
 */
import * as Sentry from "@sentry/nextjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { subscribeToVenueOrders, type ConnectionState } from "@/lib/realtime/orders-channel";
import { createAlertTracker } from "@/lib/sound/new-order-alert";
import { DEFAULT_SOUND_SETTINGS, loadSoundSettings, saveSoundSettings, type SoundSettings } from "@/lib/sound/settings";
import { createBrowserSoundEngine, type SoundEngine } from "@/lib/sound/engine";
import { createClient } from "@/lib/supabase/client";
import { fetchActiveOrders, fetchOrderById } from "@/lib/staff/orders-query";
import { mergeFetched, noteGone, noteMissing, noteOrder, normalizeOrders, removeOrder, upsertOrder, type FreshRows, type SeenRanks, type SoftGone, type StaffOrder } from "@/lib/staff/orders";
import { fetchOpenRequests, fetchRequestById } from "@/lib/staff/requests-query";
import { compareRequests, mergeFetchedRequests, noteRequest, noteResolved, normalizeRequests, removeRequest, upsertRequest, type StaffRequest } from "@/lib/staff/requests";
import { createOutageReporter, reportFailure } from "@/lib/report-failure-client";

/** Rezervno tiho učitavanje liste dok je tab vidljiv (ako Realtime tiho prestane da radi). */
export const FALLBACK_POLL_MS = 30_000;
/** Toliko uzastopnih neuspjelih tihih učitavanja pokazuje oznaku o prekidu veze. */
export const SILENT_FAILURES_BEFORE_WARNING = 2;
/** F168: „spaja se“ koje traje duže od ovoga prikazuje se kao prekid veze (upozorenje), ne kao vječno čekanje. */
export const CONNECTING_TIMEOUT_MS = 20_000;
export const REALTIME_DOWN_REPORT_MS = 60_000;
const REALTIME_DOWN_TICK_MS = 10_000;
/** F200/F205: razmak do novog pokušaja pretplate ako priprema pukne ili se kanal zatvori (udvostručava se do gornje granice). */
export const SUBSCRIBE_RETRY_BASE_MS = 1_000;
export const SUBSCRIBE_RETRY_MAX_MS = 30_000;
/** F205: ako se kanal u grešci ni poslije ovoga nije sam spojio, uklanja se i pravi novi. */
export const RESUBSCRIBE_AFTER_ERROR_MS = 30_000;

export type RealtimeState = "connecting" | "connected" | "disconnected";

export type Load = { kind: "loading" } | { kind: "error" } | { kind: "ready" };

type Ctx = {
  orders: StaffOrder[];
  /** F058: otvoreni pozivi konobara i zahtjevi za plaćanje (prazno ako se ne prate). */
  requests: StaffRequest[];
  /** F166: false dok pozivi nisu uspješno učitani (tada prazna lista ne znači „nema poziva“). */
  requestsReady: boolean;
  /** F167: true ako je zadnje učitavanje poziva palo (razlikuje „još se učitava“ od „nije uspjelo“). */
  requestsFailed: boolean;
  /** F167: stanje Realtime veze: „connecting“ do prvog SUBSCRIBED (nikad lažno „connected“); „disconnected“ i kad nema sesije. */
  realtime: RealtimeState;
  /** F058: odmah primjenjuje zahtjev iz odgovora akcije. */
  applyRequest: (request: StaffRequest) => void;
  load: Load;
  conn: ConnectionState;
  reload: (silent: boolean) => Promise<void>;
  /** F056: odmah primjenjuje porudžbinu iz odgovora akcije (bez čekanja Realtime-a). */
  applyOrder: (order: StaffOrder) => void;
  soundActive: boolean;
  activateSound: () => void;
  /** F055: podešavanje zvuka (pamti se na uređaju). */
  soundSettings: SoundSettings;
  setSoundMuted: (muted: boolean) => void;
  /** Mijenja jačinu odmah; probni zvuk se pušta zasebno (previewSound) poslije puštanja klizača. */
  setSoundVolume: (volume: number) => void;
  previewSound: () => void;
};

const StaffOrdersContext = createContext<Ctx | null>(null);

export function useStaffOrders(): Ctx {
  const v = useContext(StaffOrdersContext);
  if (!v) throw new Error("useStaffOrders mora biti unutar StaffOrdersProvider");
  return v;
}

/** Stanje zvuka za dugme; null izvan provajdera (npr. u izolovanim testovima). */
export function useStaffOrdersOptional(): Ctx | null {
  return useContext(StaffOrdersContext);
}

export function StaffOrdersProvider({
  venueId,
  initialOrders,
  initialRequests,
  children,
}: {
  venueId: string;
  initialOrders: StaffOrder[] | null;
  /** F058: undefined = pozivi se ne prate; null = početno učitavanje nije uspjelo (oporavlja se rezervnim učitavanjem). */
  initialRequests?: StaffRequest[] | null;
  children: React.ReactNode;
}) {
  const [orders, setOrders] = useState<StaffOrder[]>(() => normalizeOrders(initialOrders ?? []));
  const trackRequests = initialRequests !== undefined;
  const [requests, setRequests] = useState<StaffRequest[]>(() => normalizeRequests(initialRequests ?? []));
  const [requestsReady, setRequestsReady] = useState(initialRequests !== null);
  const requestTrackerRef = useRef(createAlertTracker());
  const [load, setLoad] = useState<Load>(initialOrders ? { kind: "ready" } : { kind: "error" });
  const [realtime, setRealtime] = useState<RealtimeState>("connecting");
  const [requestsFailed, setRequestsFailed] = useState(false);
  const [connectingStale, setConnectingStale] = useState(false);
  const effRealtime: RealtimeState = realtime === "connecting" && connectingStale ? "disconnected" : realtime;
  const conn: ConnectionState = effRealtime === "disconnected" ? "disconnected" : "connected";
  const clientRef = useRef<ReturnType<typeof createClient> | null>(null);
  const getClient = () => (clientRef.current ??= createClient());

  // Zvuk: engine se pravi tek u browseru (lijeno), tracker pamti već viđene porudžbine.
  const engineRef = useRef<SoundEngine | null>(null);
  const getEngine = () => (engineRef.current ??= createBrowserSoundEngine());
  const trackerRef = useRef(createAlertTracker());
  const subscribeSound = useCallback((cb: () => void) => getEngine().subscribe(cb), []);
  const soundActive = useSyncExternalStore(
    subscribeSound,
    () => engineRef.current?.isActive() ?? false,
    () => false,
  );
  // F168: engine javlja false kad browser ne dozvoli zvuk; to se prijavljuje (ne guta se tiho).
  const activateAndReport = useCallback(async () => {
    try {
      if (!(await getEngine().activate())) Sentry.captureMessage("sound: activate() returned false", "warning");
    } catch (e) {
      Sentry.captureException(e);
    }
  }, []);
  const activateSound = useCallback(() => void activateAndReport(), [activateAndReport]);

  const [soundSettings, setSoundSettings] = useState<SoundSettings>(DEFAULT_SOUND_SETTINGS);
  const settingsRef = useRef<SoundSettings>(DEFAULT_SOUND_SETTINGS);
  const applySettings = useCallback((s: SoundSettings) => {
    settingsRef.current = s;
    setSoundSettings(s);
    getEngine().setMuted(s.muted);
    getEngine().setVolume(s.volume);
  }, []);
  // Čita se tek u browseru (izbjegava hydration razliku); neispravno/blokirano skladište daje podrazumijevano.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- jednokratno čitanje localStorage poslije prvog crtanja
    applySettings(loadSoundSettings());
  }, [applySettings]);
  const setSoundMuted = useCallback(
    (muted: boolean) => {
      applySettings({ ...settingsRef.current, muted });
      saveSoundSettings(settingsRef.current);
      if (!muted) void activateAndReport();
    },
    [applySettings, activateAndReport],
  );
  const setSoundVolume = useCallback(
    (volume: number) => {
      applySettings({ ...settingsRef.current, volume });
      saveSoundSettings(settingsRef.current);
    },
    [applySettings],
  );
  const previewSound = useCallback(() => void getEngine().preview(), []);

  // Telefon može uspavati AudioContext; engine javlja promjenu stanja (statechange) pa dugme odmah pokaže „nije aktivan“.
  useEffect(() => {
    const engine = getEngine();
    return () => engine.dispose();
  }, []);

  // Pravilo zvuka (AS-125): tek kad je lista pouzdano učitana; prvo učitavanje samo pamti zatečene.
  useEffect(() => {
    if (load.kind !== "ready") return;
    if (trackerRef.current.observe(orders)) engineRef.current?.play("order");
  }, [orders, load.kind]);

  // F058: zatečeni zahtjevi ne sviraju; svaki novi svira tačno jednom (po vrsti). Prvo opažanje samo pamti zatečene.
  useEffect(() => {
    // F168: ne zavisi od učitavanja porudžbina; pozivi koji stignu dok su porudžbine u grešci svejedno sviraju jednom.
    if (!trackRequests || !requestsReady) return;
    const open = requests.map((r) => ({ id: r.id, status: "pending" as const }));
    if (!requestTrackerRef.current.observe(open)) return;
    // F200: kad ih stigne više odjednom, vrsta zvuka je ona najnovijeg (po created_at).
    const newest = requests.filter((r) => !requestPlayed.current.has(r.id)).sort(compareRequests).at(-1);
    for (const r of requests) requestPlayed.current.add(r.id);
    engineRef.current?.play(newest?.kind ?? "waiter");
  }, [requests, trackRequests, requestsReady]);

  const requestPlayed = useRef<Set<string>>(new Set(initialRequests?.map((r) => r.id)));

  // F057: najviši viđeni status po porudžbini; stariji podatak (Realtime, reload, odgovor akcije) ga ne prepisuje.
  const [seen] = useState<SeenRanks>(() => {
    const m: SeenRanks = new Map();
    for (const o of initialOrders ?? []) noteOrder(m, o);
    for (const r of initialRequests ?? []) noteRequest(m, r);
    return m;
  });
  // Privremeno nestali (null iz pojedinačnog čitanja): oživljava ih lista čije je učitavanje počelo poslije.
  const [soft] = useState<SoftGone>(() => new Map());
  const loadsStarted = useRef(0);
  // F229: redovi stigli događajem dok traje učitavanje; stariji odgovor ih ne smije ukloniti.
  const [fresh] = useState<FreshRows>(() => new Map());
  // F229: redni broj najnovijeg primijenjenog odgovora po listi; odgovor ranije pokrenutog učitavanja se odbacuje.
  const applied = useRef({ orders: 0, requests: 0 });
  // Brojač događaja: ako je tokom reload-a stigao događaj, lista se učitava još jednom.
  const eventSeq = useRef(0);
  const failRef = useRef(0);
  const outage = useRef(createOutageReporter("staff: order list refresh keeps failing"));
  const [pollFailed, setPollFailed] = useState(false);

  const reload = useCallback(
    async (silent: boolean) => {
      if (!silent) setLoad({ kind: "loading" });
      for (let attempt = 0; attempt < 3; attempt++) {
        const startSeq = eventSeq.current;
        const startedSeq = ++loadsStarted.current;
        // F059: obje liste se čitaju nezavisno; neuspjeh jedne ne smije zaustaviti osvježavanje druge.
        const [ordersRes, reqRes] = await Promise.allSettled([
          fetchActiveOrders(getClient(), venueId),
          trackRequests ? fetchOpenRequests(getClient(), venueId) : Promise.resolve(null),
        ]);
        let failed = false;
        if (ordersRes.status === "fulfilled") {
          if (startedSeq > applied.current.orders) {
            applied.current.orders = startedSeq;
            setOrders((cur) => mergeFetched(cur, ordersRes.value, seen, { soft, startedSeq, fresh }));
          }
          setLoad({ kind: "ready" });
        } else {
          failed = true;
          if (!silent && startedSeq > applied.current.orders) setLoad({ kind: "error" });
        }
        if (reqRes.status === "fulfilled") {
          const reqList = reqRes.value;
          if (reqList) {
            if (startedSeq > applied.current.requests) {
              applied.current.requests = startedSeq;
              setRequests((cur) => mergeFetchedRequests(cur, reqList, seen, { soft, startedSeq, fresh }));
            }
            setRequestsReady(true);
            setRequestsFailed(false);
          }
        } else {
          failed = true;
          setRequestsFailed(true);
        }
        // F229 (AS-167): osvježavanje se ponavlja svakih 30 s, pa se prekid prijavljuje jednom, a ne pri svakom pokušaju.
        const cause = [ordersRes, reqRes].find((r) => r.status === "rejected")?.reason;
        outage.current.record(cause, !silent);
        if (failed) {
          failRef.current += 1;
          if (failRef.current >= SILENT_FAILURES_BEFORE_WARNING) setPollFailed(true);
          return;
        }
        failRef.current = 0;
        setPollFailed(false);
        if (eventSeq.current === startSeq) return;
      }
    },
    [venueId, seen, soft, fresh, trackRequests],
  );

  const applyOrder = useCallback((o: StaffOrder) => {
    eventSeq.current += 1;
    if (!noteOrder(seen, o)) return;
    fresh.set(o.id, loadsStarted.current);
    setOrders((cur) => upsertOrder(cur, o));
  }, [seen, fresh]);

  const applyRequest = useCallback((r: StaffRequest) => {
    eventSeq.current += 1;
    if (!noteRequest(seen, r)) return;
    fresh.set(r.id, loadsStarted.current);
    setRequests((cur) => upsertRequest(cur, r));
  }, [seen, fresh]);

  // F167: ako početno učitavanje poziva nije uspjelo, odmah pokušaj ponovo (ne čekaj 30 s ni SUBSCRIBED), pa „nije učitano“ ne traje.
  const retriedRequests = useRef(false);
  useEffect(() => {
    if (!trackRequests || initialRequests !== null || retriedRequests.current) return;
    retriedRequests.current = true;
    void reload(true);
  }, [trackRequests, initialRequests, reload]);

  // Rezervno učitavanje na 30 s dok je tab vidljiv.
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) void reload(true);
    }, FALLBACK_POLL_MS);
    return () => clearInterval(id);
  }, [reload]);

  // F168: „spaja se“ predugo = prekid veze (upozorenje), a ne vječno čekanje.
  useEffect(() => {
    if (realtime !== "connecting") return;
    const id = setTimeout(() => setConnectingStale(true), CONNECTING_TIMEOUT_MS);
    return () => {
      clearTimeout(id);
      setConnectingStale(false);
    };
  }, [realtime]);

  // F226 (AS-167): kanal koji ostane prekinut prijavljuje se jednom po prekidu. Računa se samo vrijeme u kom je tab
  // vidljiv, uređaj na mreži i korisnik prijavljen: telefon koji spava ili je nakratko bez mreže nije kvar.
  const signedOut = useRef(false);
  const downReported = useRef(false);
  useEffect(() => {
    if (effRealtime === "connected") downReported.current = false;
    if (effRealtime !== "disconnected") return;
    let down = 0;
    const id = setInterval(() => {
      if (downReported.current) return;
      down = navigator.onLine === false || document.hidden || signedOut.current ? 0 : down + REALTIME_DOWN_TICK_MS;
      if (down < REALTIME_DOWN_REPORT_MS) return;
      downReported.current = true;
      reportFailure("realtime: orders channel stays down");
    }, REALTIME_DOWN_TICK_MS);
    return () => clearInterval(id);
  }, [effRealtime]);

  useEffect(() => {
    const client = getClient();
    let alive = true;
    let sub: { unsubscribe: () => void } | null = null;
    // F205: broj tekuće pretplate; sve što javi ranija (i dok se uklanja) se zanemaruje.
    let generation = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let errorTimer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    let reported = false;
    let connectedAt: number | null = null;
    let sessionLost = false;
    let hasSession = false;
    let channelState: RealtimeState = "connecting";
    // F168: nova pretplata počinje iznova kao „spaja se“ (ne nasljeđuje staro stanje).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- stanje veze se vraća na početno pri ponovnoj pretplati
    setRealtime("connecting");
    const { data: authSub } = client.auth.onAuthStateChange((event, session) => {
      // Dug rad panela: token se osvježava, Realtime mora dobiti novi.
      if (session?.access_token && (event === "TOKEN_REFRESHED" || event === "SIGNED_IN")) {
        hasSession = true;
        void Promise.resolve(client.realtime.setAuth(session.access_token)).catch((e) => Sentry.captureException(e));
        if (sessionLost) {
          // F205: poslije odjave stari kanal ne vrijedi: nova pretplata i nova lista. Odloženo, jer supabase poziv
          // unutar onAuthStateChange može da se zaglavi.
          sessionLost = false;
          signedOut.current = false;
          failures = 0;
          drop();
          retryTimer = setTimeout(() => {
            restart();
            void reload(true);
          }, 0);
        } else if (channelState !== "connecting") setRealtime(channelState);
      }
      // F168: odjava ili istekla sesija: kanal više nema token, to se mora vidjeti.
      if (event === "SIGNED_OUT" || (event === "TOKEN_REFRESHED" && !session?.access_token)) {
        hasSession = false;
        sessionLost = true;
        signedOut.current = true;
        setRealtime("disconnected");
      }
    });
    const connect = async () => {
      const own = generation;
      const current = () => alive && own === generation;
      const { data, error } = await client.auth.getSession();
      if (!current()) return;
      if (error) throw error;
      hasSession = Boolean(data.session?.access_token);
      if (data.session?.access_token) await client.realtime.setAuth(data.session.access_token);
      if (!current()) return;
      // Bez sesije pretplata nema token pa ne stižu događaji: to se mora vidjeti, ne tiho „connected“.
      sessionLost = !hasSession;
      signedOut.current = !hasSession;
      if (!hasSession) setRealtime("disconnected");
      sub = subscribeToVenueOrders(client, venueId, {
        onChange: (id) => {
          if (!current()) return;
          eventSeq.current += 1;
          void fetchOrderById(client, venueId, id)
            .then((o) => {
              if (!alive) return;
              eventSeq.current += 1;
              if (!o) {
                noteMissing(seen, soft, id, loadsStarted.current);
                setOrders((cur) => removeOrder(cur, id));
                return;
              }
              if (!noteOrder(seen, o)) return; // stariji odgovor stigao poslije novijeg
              fresh.set(o.id, loadsStarted.current);
              setOrders((cur) => upsertOrder(cur, o));
            })
            .catch((e) => {
              Sentry.captureException(e);
              void reload(true);
            });
        },
        onDelete: (id) => {
          if (!current()) return;
          eventSeq.current += 1;
          noteGone(seen, id);
          setOrders((cur) => removeOrder(cur, id));
        },
        onConnected: () => {
          if (current()) void reload(true);
        },
        onState: (s) => {
          if (!current()) return; // uklanjanje kanala javlja CLOSED i poslije gašenja
          channelState = s;
          setRealtime(s === "connected" && !hasSession ? "disconnected" : s);
          if (s === "connected") {
            clearTimeout(errorTimer);
            clearTimeout(retryTimer);
            errorTimer = retryTimer = undefined;
            connectedAt ??= Date.now();
            reported = false;
            return;
          }
          // Veza koja je dugo radila počinje iznova od najkraćeg razmaka; ona koja odmah puca ga produžava.
          if (connectedAt !== null && Date.now() - connectedAt >= SUBSCRIBE_RETRY_MAX_MS) failures = 0;
          connectedAt = null;
          // Kanal u grešci biblioteka sama pokušava ponovo; ako ne uspije, pravi se novi.
          errorTimer ??= setTimeout(restart, RESUBSCRIBE_AFTER_ERROR_MS);
        },
        onClosed: () => {
          if (!current()) return;
          clearTimeout(errorTimer);
          errorTimer = undefined;
          scheduleRestart();
        },
        requests: trackRequests
          ? {
              onChange: (id) => {
                if (!current()) return;
                eventSeq.current += 1;
                void fetchRequestById(client, venueId, id)
                  .then((r) => {
                    if (!alive) return;
                    eventSeq.current += 1;
                    if (!r) {
                      noteMissing(seen, soft, id, loadsStarted.current);
                      setRequests((cur) => removeRequest(cur, id));
                      return;
                    }
                    if (!noteRequest(seen, r)) return;
                    fresh.set(r.id, loadsStarted.current);
                    setRequests((cur) => upsertRequest(cur, r));
                  })
                  .catch((e) => {
                    Sentry.captureException(e);
                    void reload(true);
                  });
              },
              onDelete: (id) => {
                if (!current()) return;
                eventSeq.current += 1;
                noteResolved(seen, id);
                setRequests((cur) => removeRequest(cur, id));
              },
            }
          : undefined,
      });
    };
    // F200: odbijen getSession/setAuth ili bačena pretplata ne smije ostati neobrađeno: prijava u Sentry (jednom) i novi pokušaj sa sve dužim razmakom.
    const start = (): void => {
      const own = generation;
      void connect().catch((e) => {
        if (!alive || own !== generation) return;
        if (!reported) Sentry.captureException(e);
        reported = true;
        setRealtime("disconnected");
        scheduleRestart();
      });
    };
    // F205: ukloni stari kanal (ako ga ima) i pretplati se iznova.
    const drop = () => {
      generation += 1;
      clearTimeout(retryTimer);
      clearTimeout(errorTimer);
      retryTimer = errorTimer = undefined;
      connectedAt = null;
      const old = sub;
      sub = null;
      old?.unsubscribe();
    };
    const restart = () => {
      drop();
      start();
    };
    const scheduleRestart = () => {
      if (retryTimer !== undefined) return;
      retryTimer = setTimeout(restart, Math.min(SUBSCRIBE_RETRY_BASE_MS * 2 ** failures, SUBSCRIBE_RETRY_MAX_MS));
      failures += 1;
    };
    start();
    const onVisible = () => {
      if (!document.hidden) void reload(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      authSub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      drop();
    };
  }, [venueId, reload, seen, soft, fresh, trackRequests]);

  const value = useMemo<Ctx>(
    () => ({ orders, requests, requestsReady, applyRequest, load, requestsFailed, realtime: pollFailed && effRealtime === "connected" ? "disconnected" : effRealtime, conn: pollFailed ? "disconnected" : conn, reload, applyOrder, soundActive, activateSound, soundSettings, setSoundMuted, setSoundVolume, previewSound }),
    [orders, requests, requestsReady, requestsFailed, applyRequest, load, conn, effRealtime, pollFailed, reload, applyOrder, soundActive, activateSound, soundSettings, setSoundMuted, setSoundVolume, previewSound],
  );
  return <StaffOrdersContext.Provider value={value}>{children}</StaffOrdersContext.Provider>;
}

/** F167: nevidljiva oznaka stanja Realtime veze; e2e čeka data-realtime="connected" umjesto fiksne pauze. */
export function RealtimeMarker() {
  const ctx = useStaffOrdersOptional();
  if (!ctx) return null;
  return <span hidden data-testid="realtime-state" data-realtime={ctx.realtime} />;
}
