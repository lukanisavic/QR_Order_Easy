"use client";
/**
 * F059: pregled stolova uživo (AS-135, AS-136). Aktivnost dolazi iz StaffOrdersProvider-a (jedna Realtime pretplata u layoutu),
 * pa se sto sam oslobađa kad su sve porudžbine poslužene/odbijene i nema otvorenih poziva. Spisak stolova dolazi sa servera
 * i tiho se osvježava rezervnim učitavanjem. Oznaka je tekst, ne samo boja.
 */
import * as Sentry from "@sentry/nextjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { FALLBACK_POLL_MS, useStaffOrders } from "@/components/staff/staff-orders-provider";
import { fetchOverviewTables } from "@/lib/staff/tables-query";
import { buildTableTiles, type OverviewTable } from "@/lib/staff/tables";

export function TablesGrid({ venueId, initialTables }: { venueId: string; initialTables: OverviewTable[] | null }) {
  const t = useTranslations("StaffTables");
  const { orders, requests, requestsReady, requestsFailed, load, conn, reload } = useStaffOrders();
  const [tables, setTables] = useState<OverviewTable[] | null>(initialTables);
  const clientRef = useRef<ReturnType<typeof createClient> | null>(null);

  const aliveRef = useRef(true);
  // Učitava spisak stolova; neuspjeh ne briše ono što već prikazujemo (ako ništa nije prikazano, ostaje poruka o grešci).
  const refreshTables = useCallback(() => {
    clientRef.current ??= createClient();
    return fetchOverviewTables(clientRef.current, venueId)
      .then((list) => {
        if (aliveRef.current) setTables(list);
      })
      .catch((e) => Sentry.captureException(e));
  }, [venueId]);

  // Rezervno osvježavanje spiska (dodan/preimenovan/deaktiviran sto) dok je tab vidljiv.
  useEffect(() => {
    aliveRef.current = true;
    const refresh = () => {
      if (!document.hidden) void refreshTables();
    };
    const id = setInterval(refresh, FALLBACK_POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      aliveRef.current = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refreshTables]);

  const tiles = useMemo(() => (tables ? buildTableTiles(tables, orders, requests) : []), [tables, orders, requests]);

  return (
    <section className="w-full max-w-5xl p-4" data-testid="tables-grid" aria-label={t("title")}>
      <h1 className="mb-3 text-xl font-semibold">{t("title")}</h1>
      {conn === "disconnected" && (
        <p role="status" className="mb-3 rounded-md border border-destructive px-3 py-2 text-sm text-destructive" data-testid="connection-lost">
          {t("connectionLost")}
        </p>
      )}
      {(tables === null || load.kind === "error" || (load.kind === "ready" && !requestsReady && requestsFailed)) && (
        <div role="alert" className="space-y-2" data-testid="tables-error">
          <p>{tables !== null && load.kind === "ready" ? t("requestsError") : t("loadError")}</p>
          <button type="button" className="min-h-11 rounded-md border px-4 text-sm focus-visible:outline-2" onClick={() => void Promise.all([reload(false), refreshTables()])}>
            {t("retry")}
          </button>
        </div>
      )}
      {tables !== null && (load.kind === "loading" || (load.kind === "ready" && !requestsReady && !requestsFailed)) && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-testid="tables-loading" aria-busy="true">
          <div className="h-24 animate-pulse rounded-md bg-muted" />
          <div className="h-24 animate-pulse rounded-md bg-muted" />
        </div>
      )}
      {tables !== null && load.kind === "ready" && requestsReady && tiles.length === 0 && (
        <p className="text-center text-muted-foreground" data-testid="tables-empty">
          {t("empty")}
        </p>
      )}
      {tables !== null && load.kind === "ready" && requestsReady && tiles.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-testid="tables-list">
          {tiles.map((tile) => (
            <li
              key={tile.id}
              className={`rounded-md border-2 p-3 text-left ${tile.free ? "border-border" : "border-amber-500 bg-amber-50 text-amber-950 dark:bg-amber-950 dark:text-amber-50"}`}
              data-testid="table-tile"
              data-table-id={tile.id}
              data-state={tile.free ? "free" : "busy"}
            >
              <h2 className="text-lg font-semibold" data-testid="table-name">
                {tile.name}
              </h2>
              {tile.free ? (
                <p className="text-sm text-muted-foreground" data-testid="table-free">
                  {t("free")}
                </p>
              ) : (
                <ul className="mt-1 space-y-1 text-sm font-medium">
                  {tile.orderCount > 0 && <li data-testid="table-orders">{t("orders", { count: tile.orderCount })}</li>}
                  {tile.requestKinds.map((k) => (
                    <li key={k} data-testid="table-request" data-kind={k}>
                      {t(`request.${k}`)}
                    </li>
                  ))}
                </ul>
              )}
              {!tile.is_active && <p className="mt-1 text-xs text-muted-foreground">{t("inactive")}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
