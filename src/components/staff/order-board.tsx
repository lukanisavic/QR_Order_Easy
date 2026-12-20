"use client";
/**
 * F052: Aktivne porudžbine uživo (AS-122, AS-123). Prikaz; stanje i pretplata žive u StaffOrdersProvider (layout osoblja).
 * Stanja: učitavanje, prazno, greška, lista.
 */
import { useTranslations } from "next-intl";
import { formatPrice } from "@/lib/format/price";
import { orderTotal } from "@/lib/staff/orders";
import { TimeAgo, useNow } from "@/components/staff/time-ago";
import { OrderActions, OrderAdvance } from "@/components/staff/order-actions";
import { ServiceRequestList } from "@/components/staff/service-request-card";
import { useStaffOrders } from "@/components/staff/staff-orders-provider";

export function OrderBoard({ showWho = false }: { showWho?: boolean } = {}) {
  const t = useTranslations("StaffOrders");
  const tw = useTranslations("StaffWho");
  const now = useNow();
  const { orders, load, conn, reload } = useStaffOrders();

  return (
    <section className="w-full max-w-5xl p-4" data-testid="order-board" aria-label={t("title")}>
      {conn === "disconnected" && (
        <p role="status" className="mb-3 rounded-md border border-destructive px-3 py-2 text-sm text-destructive" data-testid="connection-lost">
          {t("connectionLost")}
        </p>
      )}
      <ServiceRequestList now={now} />
      {load.kind === "loading" && (
        <div className="space-y-3" data-testid="orders-loading" aria-busy="true">
          <div className="h-24 animate-pulse rounded-md bg-muted" />
          <div className="h-24 animate-pulse rounded-md bg-muted" />
        </div>
      )}
      {load.kind === "error" && (
        <div role="alert" className="space-y-2" data-testid="orders-error">
          <p>{t("loadError")}</p>
          <button type="button" className="min-h-11 rounded-md border px-4 text-sm focus-visible:outline-2" onClick={() => void reload(false)}>
            {t("retry")}
          </button>
        </div>
      )}
      {load.kind === "ready" && orders.length === 0 && (
        <p className="text-center text-muted-foreground" data-testid="staff-empty">
          {t("empty")}
        </p>
      )}
      {load.kind === "ready" && orders.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="order-list">
          {orders.map((o) => (
            <li key={o.id} className="min-w-0 rounded-md border p-3 text-left" data-testid="order-card" data-order-id={o.id}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold" data-testid="order-table">
                  {o.table_name ?? t("noTable")}
                </h2>
                <span className="text-sm text-muted-foreground" data-testid="order-number">
                  #{o.daily_number}
                </span>
              </div>
              <TimeAgo createdAt={o.created_at} now={now} />
              <p className="text-xs text-muted-foreground" data-testid="order-status">
                {t(`status.${o.status}`)}
              </p>
              {showWho && o.status !== "pending" && o.status !== "rejected" && (
                <p className="text-xs text-muted-foreground" data-testid="order-accepted-by">
                  {tw("acceptedBy")}: {o.accepted_by_name?.trim() || tw("unknown")}
                </p>
              )}
              <ul className="mt-2 space-y-1" data-testid="order-items">
                {o.items.map((i) => (
                  <li key={i.id} data-testid="order-item">
                    <span data-testid="item-line">
                      <span data-testid="item-quantity">{i.quantity}×</span> <span data-testid="item-name">{i.name_snapshot}</span>
                    </span>
                    {i.note && (
                      <p className="whitespace-pre-line text-sm italic text-muted-foreground [overflow-wrap:anywhere]" data-testid="item-note">
                        {i.note}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              {o.note && (
                <p className="mt-2 whitespace-pre-line rounded bg-muted px-2 py-1 text-sm [overflow-wrap:anywhere]" data-testid="order-note">
                  {t("orderNote")}: {o.note}
                </p>
              )}
              <p className="mt-2 text-right font-semibold" data-testid="order-total">
                {t("total")}: {formatPrice(orderTotal(o.items))}
              </p>
              {o.status === "pending" && <OrderActions orderId={o.id} />}
              <OrderAdvance orderId={o.id} status={o.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
