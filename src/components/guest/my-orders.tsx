"use client";
/**
 * MyOrders — „Moje porudžbine“: porudžbine poslate sa ovog uređaja (posljednja 4 sata).
 * AS-113: lista dolazi iz RPC-a filtriranog po tokenu uređaja; tuđe porudžbine se ne vide.
 * Stanja: učitavanje, prazno, greška, lista.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/format/price";
import { gt } from "@/lib/guest/t";
import { GuestPanel } from "@/components/guest/panel";
import { CARD, PanelIcon, PRIMARY } from "@/components/guest/ui";
import { getDeviceToken, type DeviceOrder, type DeviceOrderStatus } from "@/lib/guest/device";
import { fetchDeviceOrders } from "@/lib/guest/device-orders-client";

const STATUS_KEY = {
  pending: "statusPending",
  accepted: "statusAccepted",
  preparing: "statusPreparing",
  ready: "statusReady",
  served: "statusServed",
  rejected: "statusRejected",
} as const satisfies Record<DeviceOrderStatus, Parameters<typeof gt>[0]>;

const STEPS = ["stepSent", "stepAccepted", "stepPreparing", "stepServed"] as const;
/** Do kog koraka je porudžbina stigla („Spremno“ još nije posluženo). */
const STEP_OF = { pending: 0, accepted: 1, preparing: 2, ready: 2, served: 3 } as const;

/** Traka koraka (design/Main.dc.html). Samo ukras: status čitaču ekrana govori natpis iznad. */
function StatusSteps({ status }: { status: Exclude<DeviceOrderStatus, "rejected"> }) {
  const reached = STEP_OF[status];
  return (
    <div className="mt-4 grid grid-cols-4 gap-1.5" aria-hidden="true" data-testid="my-order-steps" data-step={reached + 1}>
      {STEPS.map((step, i) => (
        <div key={step} className="min-w-0">
          <div className={`h-[7px] rounded-full ${i <= reached ? "guest-step-on" : "bg-border"}`} />
          <p className={`mt-1.5 text-center text-xs leading-tight ${i === reached ? "font-bold" : "text-muted-foreground"}`}>{gt(step)}</p>
        </div>
      ))}
    </div>
  );
}

/** „14:05“ po vremenu lokala; prazno kad vrijeme nije poznato. */
function orderTime(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("sr-Latn-ME", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Podgorica" });
}

export const MY_ORDERS_POLL_MS = 3000;
/** F200: upit koji ne odgovori za ovoliko se prekida i smatra neuspjelim (napomena o zastarjelom statusu). */
export const MY_ORDERS_TIMEOUT_MS = 10_000;
/** Razlog prekida kad se prikaz zatvori: takav upit nije greška. */
const CLOSED = "closed";

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; orders: DeviceOrder[]; stale?: boolean };

export function MyOrders({ token, onClose, onOrderMore }: { token: string; onClose: () => void; onOrderMore: () => void }) {
  const [state, setState] = useState<State>({ kind: "loading" });

  // F200: redni brojevi upita; busy = upit na koji se još čeka (0 = nema), applied = posljednji primijenjeni odgovor.
  const started = useRef(0);
  const busy = useRef(0);
  const applied = useRef(0);
  const inFlight = useRef(new Set<AbortController>());

  const load = useCallback(async (silent = false) => {
    if (silent && busy.current !== 0) return; // prethodni poll još traje: ne gomilaj upite
    const id = ++started.current;
    busy.current = id;
    if (!silent) setState({ kind: "loading" });
    const fail = () => {
      if (id < applied.current) return; // noviji upit je već uspio
      // tihi poll: zadrži posljednje prikazane podatke uz napomenu (F155); samo prvo učitavanje/retry prikazuje grešku
      if (!silent) setState({ kind: "error" });
      else setState((cur) => (cur.kind === "ready" ? { ...cur, stale: true } : cur));
    };
    const controller = new AbortController();
    inFlight.current.add(controller);
    const timeout = setTimeout(() => controller.abort(), MY_ORDERS_TIMEOUT_MS);
    try {
      const res = await fetchDeviceOrders({ token, deviceToken: getDeviceToken() }, controller.signal);
      if (!res.ok) fail();
      else if (id > applied.current) {
        applied.current = id;
        setState({ kind: "ready", orders: res.orders });
      }
    } catch {
      if (controller.signal.reason !== CLOSED) fail();
    } finally {
      clearTimeout(timeout);
      inFlight.current.delete(controller);
      if (busy.current === id) busy.current = 0;
    }
  }, [token]);

  useEffect(() => {
    const requests = inFlight.current;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    return () => {
      requests.forEach((c) => c.abort(CLOSED));
      requests.clear();
      busy.current = 0;
    };
  }, [load]);

  // AS-111/AS-112: status uživo — RPC poll svakih 3 s dok je tab vidljiv (anon nema Realtime pristup tabelama).
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer === null) timer = setInterval(() => void load(true), MY_ORDERS_POLL_MS);
    };
    const stop = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else {
        void load(true);
        start();
      }
    };
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  return (
    <GuestPanel title={gt("myOrders")} testId="my-orders-panel" closeTestId="my-orders-close" onClose={onClose}>
      {state.kind === "loading" && (
        <div className="space-y-3" data-testid="my-orders-loading" aria-busy="true">
          <div className={`${CARD} h-32 animate-pulse`} />
          <div className={`${CARD} h-32 animate-pulse`} />
          <span className="sr-only">{gt("myOrdersLoading")}</span>
        </div>
      )}

      {state.kind === "error" && (
        <div className={`${CARD} px-6 py-9 text-center`} data-testid="my-orders-error">
          <p role="alert" className="mb-5 text-[17px] font-medium leading-relaxed text-destructive">{gt("myOrdersError")}</p>
          <button type="button" className={PRIMARY} data-testid="my-orders-retry" onClick={() => void load()}>
            {gt("myOrdersRetry")}
          </button>
        </div>
      )}

      {state.kind === "ready" && state.stale && (
        <p role="status" className="mb-4 rounded-xl border-[1.5px] border-destructive bg-card px-4 py-3 text-[15px] font-medium text-destructive" data-testid="my-orders-stale">
          {gt("myOrdersStale")}
        </p>
      )}

      {state.kind === "ready" && state.orders.length === 0 && (
        <div className={`${CARD} px-6 py-9 text-center`} data-testid="my-orders-empty">
          <PanelIcon d="M6 3H18V21L15 19L12 21L9 19L6 21ZM9 8H15M9 12H15" />
          <p className="mb-5 mt-3 text-[17px] leading-relaxed">{gt("myOrdersEmpty")}</p>
          <button type="button" className={PRIMARY} data-testid="my-orders-order" onClick={onOrderMore}>
            {gt("orderAnother")}
          </button>
        </div>
      )}

      {state.kind === "ready" && state.orders.length > 0 && (
        <>
          <ul className="space-y-4">
            {state.orders.map((o) => (
              <li key={o.id} className={`${CARD} px-4 py-[18px] [overflow-wrap:anywhere]`} data-testid="my-order" data-order-id={o.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-lg font-bold">
                    {gt("orderLabel")} <span data-testid="my-order-number">#{o.dailyNumber}</span>
                  </p>
                  <p
                    className={`rounded-full border-[1.5px] px-3 py-0.5 text-sm font-semibold ${o.status === "rejected" ? "border-destructive text-destructive" : "border-foreground bg-secondary"}`}
                    data-testid="my-order-status"
                  >
                    {gt(STATUS_KEY[o.status])}
                  </p>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {gt("myOrdersTable")}: {o.tableName}
                  {orderTime(o.createdAt) && ` · ${orderTime(o.createdAt)}`}
                </p>
                <ul className="mt-3 space-y-1.5 text-base">
                  {o.items.map((i, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-3" data-testid="my-order-item">
                      <span className="min-w-0">
                        {i.quantity}× {i.name}
                        {i.note && <span className="block text-sm italic text-muted-foreground">{i.note}</span>}
                      </span>
                      <span className="whitespace-nowrap tabular-nums">{formatPrice(i.price * i.quantity)}</span>
                    </li>
                  ))}
                </ul>
                {o.note && <p className="mt-2 text-sm italic text-muted-foreground">{o.note}</p>}
                {o.status !== "rejected" && <StatusSteps status={o.status} />}
                <p className="mt-3 flex justify-between gap-3 border-t border-border pt-2.5 font-bold">
                  <span>{gt("cartTotal")}</span> <span className="whitespace-nowrap tabular-nums">{formatPrice(o.total)}</span>
                </p>
                {o.status === "rejected" && o.rejectReason && (
                  <p className="mt-3 rounded-xl border-[1.5px] border-destructive bg-white px-3 py-2 text-[15px] font-medium text-destructive" data-testid="my-order-reject">
                    {gt("myOrdersRejectReason")}: {o.rejectReason}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <button type="button" className={`${PRIMARY} mt-[18px] min-h-14`} data-testid="my-orders-order" onClick={onOrderMore}>
            {gt("orderAnother")}
          </button>
        </>
      )}
    </GuestPanel>
  );
}
