import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { podgoricaDate } from "@/lib/admin/trial-expiring";
import { loadOwnerStats } from "@/lib/stats/owner-load";
import { BEST_SELLER_PERIODS, chartTick, parseBestSellerPeriod, parseChartPeriod } from "@/lib/stats/owner-stats";
import { createClient } from "@/lib/supabase/server";

type Props = { period?: string; chart?: string };

/** Server komponenta: statistika samo trenutnog lokala iz dnevnih tabela (RLS je druga linija odbrane). */
export async function OwnerStatsSection({ period, chart }: Props) {
  const t = await getTranslations("PanelStats");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const best = parseBestSellerPeriod(period);
  const chartPeriod = parseChartPeriod(chart);
  const supabase = await createClient();
  const res = await loadOwnerStats(supabase, access.venueId, podgoricaDate(new Date()), best, chartPeriod);
  if (!res.ok) {
    return (
      <p role="alert" className="text-destructive" data-testid="stats-load-error">{t("loadError")}</p>
    );
  }
  const { counts, serveMinutes, best: top, chart: series } = res.data;
  const max = Math.max(1, ...series.map((s) => s.orders));
  const link = (p: string, c: string) => `/panel/statistika?period=${p}&chart=${c}`;
  const pill = (active: boolean) =>
    `rounded-md border px-3 py-1 text-sm focus-visible:outline focus-visible:outline-2 ${active ? "bg-primary text-primary-foreground" : ""}`;
  return (
    <div className="flex flex-col gap-6" data-testid="stats-section">
      <h1 className="text-xl font-semibold">{t("title")}</h1>

      <section aria-labelledby="stats-counts" className="flex flex-col gap-2">
        <h2 id="stats-counts" className="font-medium">{t("countsTitle")}</h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {([["today", counts.today], ["week", counts.week], ["month", counts.month]] as const).map(([k, n]) => (
            <div key={k} className="rounded-lg border p-3" data-testid={`stats-count-${k}`}>
              <dt className="text-sm text-muted-foreground">{t(k)}</dt>
              <dd className="text-2xl font-semibold">{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="stats-serve" className="flex flex-col gap-2">
        <h2 id="stats-serve" className="font-medium">{t("serveTitle")}</h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {([["today", serveMinutes.today], ["week", serveMinutes.week], ["month", serveMinutes.month]] as const).map(([k, min]) => (
            <div key={k} className="rounded-lg border p-3" data-testid={`stats-serve-${k}`}>
              <dt className="text-sm text-muted-foreground">{t(k)}</dt>
              <dd className="text-2xl font-semibold">{min === null ? t("serveNone") : t("serveMinutes", { minutes: min })}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-muted-foreground">{t("serveHint")}</p>
      </section>

      <section aria-labelledby="stats-best" className="flex flex-col gap-2">
        <h2 id="stats-best" className="font-medium">{t("bestTitle")}</h2>
        <nav aria-label={t("bestPeriodLabel")} className="flex flex-wrap gap-2">
          {BEST_SELLER_PERIODS.map((p) => (
            <Link key={p} href={link(p, chartPeriod)} aria-current={p === best ? "true" : undefined} data-testid={`stats-period-${p}`} className={pill(p === best)}>
              {t(`period_${p}`)}
            </Link>
          ))}
        </nav>
        {top.length === 0 ? (
          <div className="flex flex-col items-start gap-2" data-testid="stats-best-empty">
            <p className="text-muted-foreground">{t("bestEmpty")}</p>
            <Link href="/panel/porudzbine" className={pill(false)}>{t("goToOrders")}</Link>
          </div>
        ) : (
          <ol className="flex flex-col divide-y rounded-lg border" data-testid="stats-best-list">
            {top.map((p, i) => (
              <li key={p.productName} className="flex items-center justify-between gap-2 p-2">
                <span>{i + 1}. {p.productName}</span>
                <span className="font-medium">{p.quantity} {t("quantity")}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="stats-chart" className="flex flex-col gap-2">
        <h2 id="stats-chart" className="font-medium">{t("chartTitle")}</h2>
        <nav className="flex gap-2">
          {(["week", "month"] as const).map((c) => (
            <Link key={c} href={link(best, c)} aria-current={c === chartPeriod ? "true" : undefined} data-testid={`stats-chart-${c}`} className={pill(c === chartPeriod)}>
              {t(c === "week" ? "chartWeekly" : "chartMonthly")}
            </Link>
          ))}
        </nav>
        {series.every((s) => s.orders === 0) ? (
          <p className="text-muted-foreground" data-testid="stats-chart-empty">{t("chartEmpty")}</p>
        ) : (
          <ul className="flex h-52 items-stretch gap-1" data-testid="stats-chart">
            {series.map((s) => (
              <li key={s.start} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1" title={t("chartBarLabel", { start: s.start, count: s.orders })}>
                <span className="text-xs font-medium tabular-nums" data-testid="stats-bar-value">{s.orders}</span>
                <div className="flex w-full flex-1 flex-col justify-end">
                  <div className="w-full rounded-t bg-primary" style={{ height: `${(s.orders / max) * 100}%` }} data-testid="stats-bar" data-start={s.start} data-orders={s.orders} aria-label={t("chartBarLabel", { start: s.start, count: s.orders })} role="img" />
                </div>
                <span aria-hidden="true" className="h-9 text-[10px] leading-none text-muted-foreground tabular-nums [writing-mode:vertical-rl] rotate-180 sm:h-auto sm:rotate-0 sm:[writing-mode:horizontal-tb]" data-testid="stats-bar-date">
                  {chartTick(s.start, chartPeriod)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
