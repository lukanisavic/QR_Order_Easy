"use client";
/**
 * F052: Aktivne porudžbine uživo (AS-122, AS-123). Prikaz; stanje i pretplata žive u StaffOrdersProvider (layout osoblja).
 * Stanja: učitavanje, prazno, greška, lista.
 * F218: kolone Na čekanju / U pripremi / Spremno kad ima širine, inače jedna lista istim redom.
 */
import { useTranslations } from "next-intl";
import { formatPrice } from "@/lib/format/price";
import { orderTotal, type StaffOrder } from "@/lib/staff/orders";
import { TimeAgo, useNow } from "@/components/staff/time-ago";
import { OrderActions, OrderAdvance } from "@/components/staff/order-actions";
import { ServiceRequestList } from "@/components/staff/service-request-card";
import { useStaffOrders } from "@/components/staff/staff-orders-provider";
import { StaffIcon } from "@/components/staff/icons";
import { CARD, CONNECTION_LOST, EMPTY, ERROR_BOX, NOTE, PLAIN_BUTTON, SKELETON } from "@/components/staff/ui";

// „Prihvaćeno“ stoji uz pripremu: porudžbina je preuzeta, sljedeći korak je „Počni pripremu“.
const COLUMNS = [
  { key: "pending", statuses: ["pending"] },
  { key: "preparing", statuses: ["accepted", "preparing"] },
  { key: "ready", statuses: ["ready"] },
] as const;

export function OrderBoard({ showWho = false }: { showWho?: boolean } = {}) {
  const t = useTranslations("StaffOrders");
  const tw = useTranslations("StaffWho");
  const now = useNow();
  const { orders, load, conn, reload } = useStaffOrders();

  const card = (o: StaffOrder) => (
    <li
      key={o.id}
      className={`${CARD} min-w-0 ${o.status === "pending" ? "border-2 border-primary shadow-sm" : ""}`}
      data-testid="order-card"
      data-order-id={o.id}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 text-[22px] leading-tight font-bold [overflow-wrap:anywhere]" data-testid="order-table">
          {o.table_name ?? t("noTable")}
        </h3>
        <span className="shrink-0">
          <TimeAgo createdAt={o.created_at} now={now} className="text-[15px] text-muted-foreground" />
        </span>
      </div>
      {/* naslov kolone već kaže status; „Prihvaćeno“ se razlikuje od „U pripremi“, pa se vidi */}
      <p className={o.status === "accepted" ? "mt-1.5 inline-block rounded-full bg-muted px-3 py-0.5 text-sm font-semibold" : "sr-only"} data-testid="order-status">
        {t(`status.${o.status}`)}
      </p>
      {showWho && o.status !== "pending" && o.status !== "rejected" && (
        <p className="mt-1 text-sm text-muted-foreground" data-testid="order-accepted-by">
          {tw("acceptedBy")}: {o.accepted_by_name?.trim() || tw("unknown")}
        </p>
      )}
      <ul className="my-2.5 space-y-1.5 text-[17px] leading-normal" data-testid="order-items">
        {o.items.map((i) => (
          <li key={i.id} data-testid="order-item">
            <span data-testid="item-line" className="[overflow-wrap:anywhere]">
              <span data-testid="item-quantity" className="font-bold">
                {i.quantity}×
              </span>{" "}
              <span data-testid="item-name">{i.name_snapshot}</span>
            </span>
            {i.note && (
              <p className={`${NOTE} mt-0.5`} data-testid="item-note">
                {i.note}
              </p>
            )}
          </li>
        ))}
      </ul>
      {o.note && (
        <p className={`${NOTE} mb-2.5`} data-testid="order-note">
          {t("orderNote")}: {o.note}
        </p>
      )}
      <div className="flex items-baseline justify-between gap-3 text-base">
        <span className="text-muted-foreground" data-testid="order-number">
          #{o.daily_number}
        </span>
        <p className="text-[17px] font-bold" data-testid="order-total">
          <span className="sr-only">{t("total")}: </span>
          {formatPrice(orderTotal(o.items))}
        </p>
      </div>
      {o.status === "pending" && <OrderActions orderId={o.id} />}
      <OrderAdvance orderId={o.id} status={o.status} />
    </li>
  );

  return (
    <section className="@container w-full max-w-6xl px-4 py-4 text-left md:px-7" data-testid="order-board" aria-label={t("title")}>
      {conn === "disconnected" && (
        <p role="status" className={CONNECTION_LOST} data-testid="connection-lost">
          <StaffIcon name="offline" size={28} />
          {t("connectionLost")}
        </p>
      )}
      <ServiceRequestList now={now} />
      {load.kind === "loading" && (
        <div className="space-y-3" data-testid="orders-loading" aria-busy="true">
          <div className={`${SKELETON} h-32`} />
          <div className={`${SKELETON} h-32`} />
        </div>
      )}
      {load.kind === "error" && (
        <div role="alert" className={ERROR_BOX} data-testid="orders-error">
          <p>{t("loadError")}</p>
          <button type="button" className={PLAIN_BUTTON} onClick={() => void reload(false)}>
            {t("retry")}
          </button>
        </div>
      )}
      {load.kind === "ready" && orders.length === 0 && (
        <p className={EMPTY} data-testid="staff-empty">
          {t("empty")}
        </p>
      )}
      {load.kind === "ready" && orders.length > 0 && (
        <div className="flex flex-col gap-5 @[700px]:grid @[700px]:grid-cols-3 @[700px]:items-start" data-testid="order-list">
          {COLUMNS.map(({ key, statuses }) => {
            const list = orders.filter((o) => (statuses as readonly string[]).includes(o.status));
            return (
              <section key={key} className={`min-w-0 ${list.length === 0 ? "hidden @[700px]:block" : ""}`} data-testid={`order-column-${key}`}>
                <h2 className="mb-3 text-lg font-bold">
                  {t(`status.${key}`)} <span className="font-medium text-muted-foreground">{list.length}</span>
                </h2>
                <ul className="flex flex-col gap-3.5">{list.map(card)}</ul>
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
