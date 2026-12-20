"use client";
/**
 * F052: Aktivne porudžbine uživo (AS-122, AS-123).
 * Lista je u klijentskom stanju: početno sa servera, dalje iz Realtime događaja; pri ponovnom spajanju
 * i pri povratku taba iz pozadine učitava se iznova. Stanja: učitavanje, prazno, greška, lista.
 */
import * as Sentry from "@sentry/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { formatPrice } from "@/lib/format/price";
import { subscribeToVenueOrders, type ConnectionState } from "@/lib/realtime/orders-channel";
import { createClient } from "@/lib/supabase/client";
import { removeOrder, normalizeOrders, orderTotal, upsertOrder, type StaffOrder } from "@/lib/staff/orders";
import { TimeAgo, useNow } from "@/components/staff/time-ago";
import { fetchActiveOrders, fetchOrderById } from "@/lib/staff/orders-query";

type Load = { kind: "loading" } | { kind: "error" } | { kind: "ready" };

export function OrderBoard({ venueId, initialOrders }: { venueId: string; initialOrders: StaffOrder[] | null }) {
  const t = useTranslations("StaffOrders");
  const now = useNow();
  const [orders, setOrders] = useState<StaffOrder[]>(() => normalizeOrders(initialOrders ?? []));
  const [load, setLoad] = useState<Load>(initialOrders ? { kind: "ready" } : { kind: "error" });
  const [conn, setConn] = useState<ConnectionState>("connected");
  const clientRef = useRef<ReturnType<typeof createClient> | null>(null);
  const getClient = () => (clientRef.current ??= createClient());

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

  return (
    <section className="w-full max-w-5xl p-4" data-testid="order-board" aria-label={t("title")}>
      {conn === "disconnected" && (
        <p role="status" className="mb-3 rounded-md border border-destructive px-3 py-2 text-sm text-destructive" data-testid="connection-lost">
          {t("connectionLost")}
        </p>
      )}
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
            <li key={o.id} className="rounded-md border p-3 text-left" data-testid="order-card" data-order-id={o.id}>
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
              <ul className="mt-2 space-y-1" data-testid="order-items">
                {o.items.map((i) => (
                  <li key={i.id} data-testid="order-item">
                    <span data-testid="item-line">
                      <span data-testid="item-quantity">{i.quantity}×</span> <span data-testid="item-name">{i.name_snapshot}</span>
                    </span>
                    {i.note && (
                      <p className="text-sm italic text-muted-foreground" data-testid="item-note">
                        {i.note}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              {o.note && (
                <p className="mt-2 rounded bg-muted px-2 py-1 text-sm" data-testid="order-note">
                  {t("orderNote")}: {o.note}
                </p>
              )}
              <p className="mt-2 text-right font-semibold" data-testid="order-total">
                {t("total")}: {formatPrice(orderTotal(o.items))}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
