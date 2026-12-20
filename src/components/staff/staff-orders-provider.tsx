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
import { mergeFetched, noteGone, noteOrder, normalizeOrders, removeOrder, upsertOrder, type SeenRanks, type StaffOrder } from "@/lib/staff/orders";

/** Rezervno tiho učitavanje liste dok je tab vidljiv (ako Realtime tiho prestane da radi). */
export const FALLBACK_POLL_MS = 30_000;
/** Toliko uzastopnih neuspjelih tihih učitavanja pokazuje oznaku o prekidu veze. */
export const SILENT_FAILURES_BEFORE_WARNING = 2;

export type Load = { kind: "loading" } | { kind: "error" } | { kind: "ready" };

type Ctx = {
  orders: StaffOrder[];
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
  children,
}: {
  venueId: string;
  initialOrders: StaffOrder[] | null;
  children: React.ReactNode;
}) {
  const [orders, setOrders] = useState<StaffOrder[]>(() => normalizeOrders(initialOrders ?? []));
  const [load, setLoad] = useState<Load>(initialOrders ? { kind: "ready" } : { kind: "error" });
  const [conn, setConn] = useState<ConnectionState>("connected");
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
  const activateSound = useCallback(() => void getEngine().activate(), []);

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
      if (!muted) void getEngine().activate();
    },
    [applySettings],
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
    if (trackerRef.current.observe(orders)) engineRef.current?.play();
  }, [orders, load.kind]);

  // F057: najviši viđeni status po porudžbini; stariji podatak (Realtime, reload, odgovor akcije) ga ne prepisuje.
  const [seen] = useState<SeenRanks>(() => {
    const m: SeenRanks = new Map();
    for (const o of initialOrders ?? []) noteOrder(m, o);
    return m;
  });
  // Brojač događaja: ako je tokom reload-a stigao događaj, lista se učitava još jednom.
  const eventSeq = useRef(0);
  const failRef = useRef(0);
  const [pollFailed, setPollFailed] = useState(false);

  const reload = useCallback(
    async (silent: boolean) => {
      if (!silent) setLoad({ kind: "loading" });
      for (let attempt = 0; attempt < 3; attempt++) {
        const startSeq = eventSeq.current;
        try {
          const list = await fetchActiveOrders(getClient(), venueId);
          setOrders((cur) => mergeFetched(cur, list, seen));
          setLoad({ kind: "ready" });
          failRef.current = 0;
          setPollFailed(false);
        } catch (e) {
          Sentry.captureException(e);
          failRef.current += 1;
          if (failRef.current >= SILENT_FAILURES_BEFORE_WARNING) setPollFailed(true);
          if (!silent) setLoad({ kind: "error" });
          return;
        }
        if (eventSeq.current === startSeq) return;
      }
    },
    [venueId, seen],
  );

  const applyOrder = useCallback((o: StaffOrder) => {
    eventSeq.current += 1;
    if (!noteOrder(seen, o)) return;
    setOrders((cur) => upsertOrder(cur, o));
  }, [seen]);

  // Rezervno učitavanje na 30 s dok je tab vidljiv.
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) void reload(true);
    }, FALLBACK_POLL_MS);
    return () => clearInterval(id);
  }, [reload]);

  useEffect(() => {
    const client = getClient();
    let alive = true;
    let sub: { unsubscribe: () => void } | null = null;
    const { data: authSub } = client.auth.onAuthStateChange((event, session) => {
      // Dug rad panela: token se osvježava, Realtime mora dobiti novi.
      if (session?.access_token && (event === "TOKEN_REFRESHED" || event === "SIGNED_IN")) {
        void client.realtime.setAuth(session.access_token);
      }
    });
    void (async () => {
      const { data } = await client.auth.getSession();
      if (!alive) return;
      if (data.session?.access_token) await client.realtime.setAuth(data.session.access_token);
      if (!alive) return;
      sub = subscribeToVenueOrders(client, venueId, {
        onChange: (id) => {
          eventSeq.current += 1;
          void fetchOrderById(client, venueId, id)
            .then((o) => {
              if (!alive) return;
              eventSeq.current += 1;
              if (!o) {
                noteGone(seen, id);
                setOrders((cur) => removeOrder(cur, id));
                return;
              }
              if (!noteOrder(seen, o)) return; // stariji odgovor stigao poslije novijeg
              setOrders((cur) => upsertOrder(cur, o));
            })
            .catch((e) => {
              Sentry.captureException(e);
              void reload(true);
            });
        },
        onDelete: (id) => {
          eventSeq.current += 1;
          noteGone(seen, id);
          setOrders((cur) => removeOrder(cur, id));
        },
        onConnected: () => void reload(true),
        onState: setConn,
      });
    })();
    const onVisible = () => {
      if (!document.hidden) void reload(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      authSub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      sub?.unsubscribe();
    };
  }, [venueId, reload, seen]);

  const value = useMemo<Ctx>(
    () => ({ orders, load, conn: pollFailed ? "disconnected" : conn, reload, applyOrder, soundActive, activateSound, soundSettings, setSoundMuted, setSoundVolume, previewSound }),
    [orders, load, conn, pollFailed, reload, applyOrder, soundActive, activateSound, soundSettings, setSoundMuted, setSoundVolume, previewSound],
  );
  return <StaffOrdersContext.Provider value={value}>{children}</StaffOrdersContext.Provider>;
}
