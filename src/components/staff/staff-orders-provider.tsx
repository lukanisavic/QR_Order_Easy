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
import { createBrowserSoundEngine, type SoundEngine } from "@/lib/sound/engine";
import { createClient } from "@/lib/supabase/client";
import { fetchActiveOrders, fetchOrderById } from "@/lib/staff/orders-query";
import { normalizeOrders, removeOrder, upsertOrder, type StaffOrder } from "@/lib/staff/orders";

export type Load = { kind: "loading" } | { kind: "error" } | { kind: "ready" };

type Ctx = {
  orders: StaffOrder[];
  load: Load;
  conn: ConnectionState;
  reload: (silent: boolean) => Promise<void>;
  soundActive: boolean;
  activateSound: () => void;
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

  const reload = useCallback(
    async (silent: boolean) => {
      if (!silent) setLoad({ kind: "loading" });
      try {
        const list = await fetchActiveOrders(getClient(), venueId);
        setOrders(list);
        setLoad({ kind: "ready" });
      } catch (e) {
        Sentry.captureException(e);
        if (!silent) setLoad({ kind: "error" });
      }
    },
    [venueId],
  );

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
          void fetchOrderById(client, venueId, id)
            .then((o) => {
              if (!alive) return;
              setOrders((cur) => (o ? upsertOrder(cur, o) : removeOrder(cur, id)));
            })
            .catch((e) => {
              Sentry.captureException(e);
              void reload(true);
            });
        },
        onDelete: (id) => setOrders((cur) => removeOrder(cur, id)),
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
  }, [venueId, reload]);

  const value = useMemo<Ctx>(
    () => ({ orders, load, conn, reload, soundActive, activateSound }),
    [orders, load, conn, reload, soundActive, activateSound],
  );
  return <StaffOrdersContext.Provider value={value}>{children}</StaffOrdersContext.Provider>;
}
