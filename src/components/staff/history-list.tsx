"use client";
/**
 * F060: istorija posluženih porudžbina iz posljednjih 7 dana (AS-137). Prva stranica dolazi sa servera,
 * ostalo se učitava dugmetom „Učitaj još“ (kursor po served_at/id). Stanja: greška, prazno, lista, učitavanje.
 */
import * as Sentry from "@sentry/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { formatPrice } from "@/lib/format/price";
import { appendPage, cursorOf, currentHistoryCutoff, formatServedAt, type HistoryOrder } from "@/lib/staff/history";
import { fetchServedPage, type HistoryPage } from "@/lib/staff/history-query";
import { orderTotal } from "@/lib/staff/orders";

export function HistoryList({ venueId, cutoff: initialCutoff, initial, showWho = false }: { venueId: string; cutoff: string; initial: HistoryPage | null; showWho?: boolean }) {
  const t = useTranslations("StaffHistory");
  const tw = useTranslations("StaffWho");
  const [orders, setOrders] = useState<HistoryOrder[]>(initial?.orders ?? []);
  const [hasMore, setHasMore] = useState(initial?.hasMore ?? false);
  const [loaded, setLoaded] = useState(initial !== null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [cutoff, setCutoff] = useState(initialCutoff);
  const clientRef = useRef<ReturnType<typeof createClient> | null>(null);
  const seenRef = useRef(false);

  // Ruter čuva stanje ekrana kad se s njega ode (Activity), pa bi se pri povratku vidjela stara lista:
  // pri svakom ponovnom prikazivanju učitava se prva stranica iznova (neuspjeh ostavlja prikazano).
  useEffect(() => {
    if (!seenRef.current) {
      seenRef.current = true;
      return;
    }
    let alive = true;
    const fresh = currentHistoryCutoff();
    clientRef.current ??= createClient();
    fetchServedPage(clientRef.current, venueId, { cutoff: fresh, cursor: null })
      .then((page) => {
        if (!alive) return;
        setCutoff(fresh);
        setOrders(page.orders);
        setHasMore(page.hasMore);
        setLoaded(true);
        setFailed(false);
      })
      .catch((e) => Sentry.captureException(e));
    return () => {
      alive = false;
    };
  }, [venueId]);

  const loadMore = useCallback(async () => {
    setBusy(true);
    setFailed(false);
    try {
      clientRef.current ??= createClient();
      const last = orders[orders.length - 1];
      const page = await fetchServedPage(clientRef.current, venueId, { cutoff, cursor: last ? cursorOf(last) : null });
      setOrders((cur) => appendPage(cur, page.orders));
      setHasMore(page.hasMore);
      setLoaded(true);
    } catch (e) {
      Sentry.captureException(e);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, [orders, venueId, cutoff]);

  return (
    <section className="w-full max-w-5xl p-4" data-testid="history" aria-label={t("title")}>
      <h1 className="mb-1 text-xl font-semibold">{t("title")}</h1>
      <p className="mb-3 text-sm text-muted-foreground">{t("subtitle")}</p>
      {!loaded && (
        <div role="alert" className="space-y-2" data-testid="history-error">
          <p>{t("loadError")}</p>
          <button type="button" disabled={busy} className="min-h-11 rounded-md border px-4 text-sm focus-visible:outline-2" onClick={() => void loadMore()}>
            {t("retry")}
          </button>
        </div>
      )}
      {loaded && orders.length === 0 && (
        <p className="text-center text-muted-foreground" data-testid="history-empty">
          {t("empty")}
        </p>
      )}
      {orders.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="history-list">
          {orders.map((o) => (
            <li key={o.id} className="min-w-0 rounded-md border p-3 text-left" data-testid="history-card" data-order-id={o.id}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold" data-testid="history-table">
                  {o.table_name ?? t("noTable")}
                </h2>
                <span className="text-sm text-muted-foreground" data-testid="history-number">
                  #{o.daily_number}
                </span>
              </div>
              <p className="text-xs text-muted-foreground" data-testid="history-served-at">
                {t("servedAt")}: {formatServedAt(o.served_at)}
              </p>
              {showWho && (
                <p className="text-xs text-muted-foreground" data-testid="history-who">
                  <span data-testid="history-accepted-by">
                    {tw("acceptedBy")}: {o.accepted_by_name?.trim() || tw("unknown")}
                  </span>
                  {" · "}
                  <span data-testid="history-served-by">
                    {tw("servedBy")}: {o.served_by_name?.trim() || tw("unknown")}
                  </span>
                </p>
              )}
              <ul className="mt-2 space-y-1" data-testid="history-items">
                {o.items.map((i) => (
                  <li key={i.id} data-testid="history-item">
                    <span>
                      {i.quantity}× {i.name_snapshot}
                    </span>
                    {i.note && (
                      <p className="whitespace-pre-line text-sm italic text-muted-foreground [overflow-wrap:anywhere]" data-testid="history-item-note">
                        {i.note}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              {o.note && (
                <p className="mt-2 whitespace-pre-line rounded bg-muted px-2 py-1 text-sm [overflow-wrap:anywhere]" data-testid="history-note">
                  {t("orderNote")}: {o.note}
                </p>
              )}
              <p className="mt-2 text-right font-semibold" data-testid="history-total">
                {t("total")}: {formatPrice(orderTotal(o.items))}
              </p>
            </li>
          ))}
        </ul>
      )}
      {busy && loaded && (
        <div className="mt-3 h-12 animate-pulse rounded-md bg-muted" data-testid="history-loading" aria-busy="true" />
      )}
      {loaded && failed && (
        <p role="alert" className="mt-3 text-sm text-destructive" data-testid="history-more-error">
          {t("loadError")}
        </p>
      )}
      {loaded && hasMore && (
        <div className="mt-4 text-center">
          <button type="button" disabled={busy} className="min-h-11 rounded-md border px-4 text-sm focus-visible:outline-2" data-testid="history-more" onClick={() => void loadMore()}>
            {t("loadMore")}
          </button>
        </div>
      )}
    </section>
  );
}
