"use client";
/**
 * MyOrders — „Moje porudžbine“: porudžbine poslate sa ovog uređaja (posljednja 4 sata).
 * AS-113: lista dolazi iz RPC-a filtriranog po tokenu uređaja; tuđe porudžbine se ne vide.
 * Stanja: učitavanje, prazno, greška, lista.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/format/price";
import { gt } from "@/lib/guest/t";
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
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-background p-4"
      role="dialog"
      aria-label={gt("myOrders")}
      data-testid="my-orders-panel"
    >
      <div className="mx-auto max-w-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">{gt("myOrders")}</h2>
          <button type="button" className="rounded-md border px-3 py-1 text-sm" data-testid="my-orders-close" onClick={onClose}>
            {gt("cartClose")}
          </button>
        </div>

        {state.kind === "loading" && (
          <div className="space-y-3" data-testid="my-orders-loading" aria-busy="true">
            <div className="h-16 animate-pulse rounded-md bg-muted" />
            <div className="h-16 animate-pulse rounded-md bg-muted" />
            <span className="sr-only">{gt("myOrdersLoading")}</span>
          </div>
        )}

        {state.kind === "error" && (
          <div data-testid="my-orders-error">
            <p role="alert" className="mb-3 text-sm text-destructive">{gt("myOrdersError")}</p>
            <button type="button" className="rounded-md border px-3 py-2 text-sm" data-testid="my-orders-retry" onClick={() => void load()}>
              {gt("myOrdersRetry")}
            </button>
          </div>
        )}

        {state.kind === "ready" && state.stale && (
          <p role="status" className="mb-3 rounded-md border border-destructive/50 p-2 text-sm text-destructive" data-testid="my-orders-stale">
            {gt("myOrdersStale")}
          </p>
        )}

        {state.kind === "ready" && state.orders.length === 0 && (
          <div data-testid="my-orders-empty">
            <p className="mb-3 text-muted-foreground">{gt("myOrdersEmpty")}</p>
            <button type="button" className="rounded-md bg-[var(--brand-color,var(--primary))] px-4 py-2 text-sm text-[var(--brand-contrast,var(--primary-foreground))]" data-testid="my-orders-order" onClick={onOrderMore}>
              {gt("orderAnother")}
            </button>
          </div>
        )}

        {state.kind === "ready" && state.orders.length > 0 && (
          <>
            <ul className="space-y-4">
              {state.orders.map((o) => (
                <li key={o.id} className="rounded-md border p-3" data-testid="my-order" data-order-id={o.id}>
                  <div className="flex items-center justify-between">
                    <p className="font-semibold" data-testid="my-order-number">#{o.dailyNumber}</p>
                    <p className="text-sm" data-testid="my-order-status">{gt(STATUS_KEY[o.status])}</p>
                  </div>
                  <p className="text-xs text-muted-foreground">{gt("myOrdersTable")}: {o.tableName}</p>
                  <ul className="mt-2 space-y-1 text-sm">
                    {o.items.map((i, idx) => (
                      <li key={idx} data-testid="my-order-item">
                        {i.quantity}× {i.name} — {formatPrice(i.price * i.quantity)}
                        {i.note && <span className="block text-xs italic">{i.note}</span>}
                      </li>
                    ))}
                  </ul>
                  {o.note && <p className="mt-2 text-sm italic">{o.note}</p>}
                  {o.status === "rejected" && o.rejectReason && (
                    <p className="mt-2 text-sm text-destructive" data-testid="my-order-reject">
                      {gt("myOrdersRejectReason")}: {o.rejectReason}
                    </p>
                  )}
                  <p className="mt-2 text-right text-sm font-semibold">{gt("cartTotal")}: {formatPrice(o.total)}</p>
                </li>
              ))}
            </ul>
            <button type="button" className="mt-4 w-full rounded-full bg-[var(--brand-color,var(--primary))] px-5 py-3 font-medium text-[var(--brand-contrast,var(--primary-foreground))]" data-testid="my-orders-order" onClick={onOrderMore}>
              {gt("orderAnother")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
