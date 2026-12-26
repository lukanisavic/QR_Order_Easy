"use client";
/**
 * F059: pregled stolova uživo (AS-135, AS-136). Aktivnost dolazi iz StaffOrdersProvider-a (jedna Realtime pretplata u layoutu),
 * pa se sto sam oslobađa kad su sve porudžbine poslužene/odbijene i nema otvorenih poziva. Spisak stolova dolazi sa servera
 * i tiho se osvježava rezervnim učitavanjem. Oznaka je tekst, ne samo boja.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { FALLBACK_POLL_MS, useStaffOrders } from "@/components/staff/staff-orders-provider";
import { fetchOverviewTables } from "@/lib/staff/tables-query";
import { createOutageReporter } from "@/lib/report-failure-client";
import { buildTableTiles, type OverviewTable } from "@/lib/staff/tables";
import { StaffIcon } from "@/components/staff/icons";
import { CONNECTION_LOST, EMPTY, ERROR_BOX, PAGE, PAGE_TITLE, PLAIN_BUTTON, SKELETON } from "@/components/staff/ui";

export function TablesGrid({ venueId, initialTables }: { venueId: string; initialTables: OverviewTable[] | null }) {
  const t = useTranslations("StaffTables");
  const { orders, requests, requestsReady, requestsFailed, load, conn, reload } = useStaffOrders();
  const [tables, setTables] = useState<OverviewTable[] | null>(initialTables);
  const clientRef = useRef<ReturnType<typeof createClient> | null>(null);

  const aliveRef = useRef(true);
  const outage = useRef(createOutageReporter("staff: table list refresh keeps failing"));
  // Učitava spisak stolova; neuspjeh ne briše ono što već prikazujemo (ako ništa nije prikazano, ostaje poruka o grešci).
  const refreshTables = useCallback(() => {
    clientRef.current ??= createClient();
    return fetchOverviewTables(clientRef.current, venueId)
      .then((list) => {
        outage.current.record();
        if (aliveRef.current) setTables(list);
      })
      .catch((e) => outage.current.record(e));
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
    <section className={PAGE} data-testid="tables-grid" aria-label={t("title")}>
      <h1 className={`${PAGE_TITLE} mb-4`}>{t("title")}</h1>
      {conn === "disconnected" && (
        <p role="status" className={CONNECTION_LOST} data-testid="connection-lost">
          <StaffIcon name="offline" size={28} />
          {t("connectionLost")}
        </p>
      )}
      {(tables === null || load.kind === "error" || (load.kind === "ready" && !requestsReady && requestsFailed)) && (
        <div role="alert" className={`${ERROR_BOX} mb-3`} data-testid="tables-error">
          <p>{tables !== null && load.kind === "ready" ? t("requestsError") : t("loadError")}</p>
          <button type="button" className={PLAIN_BUTTON} onClick={() => void Promise.all([reload(false), refreshTables()])}>
            {t("retry")}
          </button>
        </div>
      )}
      {tables !== null && (load.kind === "loading" || (load.kind === "ready" && !requestsReady && !requestsFailed)) && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" data-testid="tables-loading" aria-busy="true">
          <div className={`${SKELETON} h-28`} />
          <div className={`${SKELETON} h-28`} />
        </div>
      )}
      {tables !== null && load.kind === "ready" && requestsReady && tiles.length === 0 && (
        <p className={EMPTY} data-testid="tables-empty">
          {t("empty")}
        </p>
      )}
      {tables !== null && load.kind === "ready" && requestsReady && tiles.length > 0 && (
        <ul className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4" data-testid="tables-list">
          {tiles.map((tile) => (
            <li
              key={tile.id}
              className={`min-w-0 rounded-2xl border-2 p-4 text-left ${tile.free ? "border-border bg-card text-card-foreground" : "border-primary bg-accent text-foreground"}`}
              data-testid="table-tile"
              data-table-id={tile.id}
              data-state={tile.free ? "free" : "busy"}
            >
              <h2 className="text-[22px] leading-tight font-bold [overflow-wrap:anywhere]" data-testid="table-name">
                {tile.name}
              </h2>
              {tile.free ? (
                <p className="mt-1 text-base text-muted-foreground" data-testid="table-free">
                  {t("free")}
                </p>
              ) : (
                <ul className="mt-1.5 space-y-1 text-base font-semibold">
                  {tile.orderCount > 0 && (
                    <li className="flex items-start gap-1.5" data-testid="table-orders">
                      <StaffIcon name="active" size={20} className="mt-0.5" />
                      {t("orders", { count: tile.orderCount })}
                    </li>
                  )}
                  {tile.requestKinds.map((k) => (
                    <li key={k} className="flex items-start gap-1.5" data-testid="table-request" data-kind={k}>
                      <StaffIcon name={k} size={20} className="mt-0.5" />
                      {t(`request.${k}`)}
                    </li>
                  ))}
                </ul>
              )}
              {!tile.is_active && <p className="mt-1 text-sm text-muted-foreground">{t("inactive")}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
