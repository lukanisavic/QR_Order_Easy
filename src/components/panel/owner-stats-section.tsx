import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CARD, ERROR_BOX, PAGE_TITLE, SECTION_TITLE } from "@/components/panel/ui";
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
      <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="stats-load-error">{t("loadError")}</p>
    );
  }
  const { counts, serveMinutes, best: top, chart: series } = res.data;
  const max = Math.max(1, ...series.map((s) => s.orders));
  const link = (p: string, c: string) => `/panel/statistika?period=${p}&chart=${c}`;
  const pill = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-xl border-[1.5px] px-4 text-base focus-visible:outline-2 ${active ? "border-primary bg-primary font-bold text-primary-foreground" : "border-input bg-card font-semibold text-card-foreground hover:bg-muted"}`;
  const tile = "rounded-xl bg-muted/60 px-4 py-3";
  const value = "text-[32px] leading-tight font-bold tracking-tight tabular-nums";
  const card = `${CARD} flex flex-col gap-3 p-5 md:px-6`;
  return (
    <div className="flex flex-col gap-5" data-testid="stats-section">
      <h1 className={PAGE_TITLE}>{t("title")}</h1>

      <section aria-labelledby="stats-counts" className={card}>
        <h2 id="stats-counts" className={SECTION_TITLE}>{t("countsTitle")}</h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {([["today", counts.today], ["week", counts.week], ["month", counts.month]] as const).map(([k, n]) => (
            <div key={k} className={tile} data-testid={`stats-count-${k}`}>
              <dt className="text-base text-muted-foreground">{t(k)}</dt>
              <dd className={value}>{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="stats-serve" className={card}>
        <h2 id="stats-serve" className={SECTION_TITLE}>{t("serveTitle")}</h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {([["today", serveMinutes.today], ["week", serveMinutes.week], ["month", serveMinutes.month]] as const).map(([k, min]) => (
            <div key={k} className={tile} data-testid={`stats-serve-${k}`}>
              <dt className="text-base text-muted-foreground">{t(k)}</dt>
              <dd className={value}>{min === null ? t("serveNone") : t("serveMinutes", { minutes: min })}</dd>
            </div>
          ))}
        </dl>
        <p className="text-[15px] text-muted-foreground">{t("serveHint")}</p>
      </section>

      <section aria-labelledby="stats-best" className={card}>
        <h2 id="stats-best" className={SECTION_TITLE}>{t("bestTitle")}</h2>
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
          <ol className="flex flex-col divide-y" data-testid="stats-best-list">
            {top.map((p, i) => (
              <li key={p.productName} className="flex items-baseline justify-between gap-3 py-3 text-lg">
                <span className="min-w-0 [overflow-wrap:anywhere]">{i + 1}. {p.productName}</span>
                <span className="shrink-0 font-bold tabular-nums">{p.quantity} {t("quantity")}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="stats-chart" className={card}>
        <h2 id="stats-chart" className={SECTION_TITLE}>{t("chartTitle")}</h2>
        <nav aria-label={t("chartTitle")} className="flex flex-wrap gap-2">
          {(["week", "month"] as const).map((c) => (
            <Link key={c} href={link(best, c)} aria-current={c === chartPeriod ? "true" : undefined} data-testid={`stats-chart-${c}`} className={pill(c === chartPeriod)}>
              {t(c === "week" ? "chartWeekly" : "chartMonthly")}
            </Link>
          ))}
        </nav>
        {series.every((s) => s.orders === 0) ? (
          <p className="text-muted-foreground" data-testid="stats-chart-empty">{t("chartEmpty")}</p>
        ) : (
          <>
          <ul className="flex flex-col gap-2 lg:h-72 lg:flex-row lg:items-stretch" data-testid="stats-chart">
            {series.map((s, i) => (
              <li key={s.start} className="flex min-w-0 items-center gap-3 lg:flex-1 lg:flex-col lg:justify-end lg:gap-1" title={t("chartBarLabel", { start: s.start, count: s.orders })}>
                <span className="order-3 w-12 shrink-0 text-right text-sm font-bold tabular-nums lg:order-none lg:w-auto lg:text-center" data-testid="stats-bar-value">{s.orders}</span>
                <div className="order-2 flex min-w-0 flex-1 items-center lg:order-none lg:w-full lg:flex-col lg:items-stretch lg:justify-end">
                  <div className={`h-5 w-(--share) rounded-r-md lg:h-(--share) lg:w-full lg:rounded-t-md lg:rounded-br-none ${i === series.length - 1 ? "bg-primary" : "bg-foreground"}`} style={{ "--share": `${(s.orders / max) * 100}%` } as React.CSSProperties} data-testid="stats-bar" data-start={s.start} data-orders={s.orders} aria-label={t("chartBarLabel", { start: s.start, count: s.orders })} role="img" />
                </div>
                <span aria-hidden="true" className={`order-1 w-12 shrink-0 text-[13px] leading-none tabular-nums lg:order-none lg:w-auto ${i === series.length - 1 ? "font-bold" : "text-muted-foreground"}`} data-testid="stats-bar-date">
                  {chartTick(s.start, chartPeriod)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-[15px] text-muted-foreground">{t("chartCurrent")}</p>
          </>
        )}
      </section>
    </div>
  );
}
