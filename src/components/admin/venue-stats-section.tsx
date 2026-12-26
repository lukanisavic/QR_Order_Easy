import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { podgoricaDate } from "@/lib/admin/trial-expiring";
import { CARD, EMPTY, ERROR_BOX, PAGE_TITLE, TEXT_LINK } from "@/components/panel/ui";
import { requireRole } from "@/lib/auth/venue-access.server";
import { reportFailure } from "@/lib/report-failure";
import { loadOwnerStats } from "@/lib/stats/owner-load";
import { BEST_SELLER_PERIODS, parseBestSellerPeriod } from "@/lib/stats/owner-stats";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Server komponenta: statistika jednog lokala za superadmina (iste dnevne tabele kao vlasnik; RLS dozvoljava superadminu). */
export async function VenueStatsSection({ venueId, period }: { venueId: string; period?: string }) {
  await requireRole("admin");
  if (!UUID.test(venueId)) notFound();
  const t = await getTranslations("AdminVenueStats");
  const p = await getTranslations("PanelStats");
  const supabase = await createClient();
  const venue = await supabase.from("venues").select("id, name").eq("id", venueId).maybeSingle();
  if (venue.error) {
    reportFailure("stats: venue lookup failed", venue.error);
    return <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="admin-stats-error">{t("loadError")}</p>;
  }
  if (!venue.data) notFound();
  const best = parseBestSellerPeriod(period);
  const res = await loadOwnerStats(supabase, venueId, podgoricaDate(new Date()), best, "week");
  if (!res.ok) {
    return <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="admin-stats-error">{t("loadError")}</p>;
  }
  const { counts, serveMinutes, best: top } = res.data;
  const pill = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-xl border-[1.5px] px-4 text-base font-semibold focus-visible:outline-2 ${active ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card"}`;
  return (
    <div className="flex w-full flex-col gap-6" data-testid="admin-venue-stats" data-venue-id={venueId}>
      <h1 className={`${PAGE_TITLE} [overflow-wrap:anywhere]`}>{t("title", { name: venue.data.name })}</h1>

      <section aria-labelledby="admin-stats-counts" className="flex flex-col gap-2">
        <h2 id="admin-stats-counts" className="text-xl font-bold">{p("countsTitle")}</h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {([["today", counts.today], ["week", counts.week], ["month", counts.month]] as const).map(([k, n]) => (
            <div key={k} className={CARD} data-testid={`admin-stats-count-${k}`}>
              <dt className="text-base text-muted-foreground">{p(k)}</dt>
              <dd className="text-3xl font-bold tabular-nums">{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="admin-stats-serve" className="flex flex-col gap-2">
        <h2 id="admin-stats-serve" className="text-xl font-bold">{p("serveTitle")}</h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {([["today", serveMinutes.today], ["week", serveMinutes.week], ["month", serveMinutes.month]] as const).map(([k, min]) => (
            <div key={k} className={CARD} data-testid={`admin-stats-serve-${k}`}>
              <dt className="text-base text-muted-foreground">{p(k)}</dt>
              <dd className="text-3xl font-bold tabular-nums">{min === null ? p("serveNone") : p("serveMinutes", { minutes: min })}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="admin-stats-best" className="flex flex-col gap-2">
        <h2 id="admin-stats-best" className="text-xl font-bold">{p("bestTitle")}</h2>
        <nav aria-label={p("bestPeriodLabel")} className="flex flex-wrap gap-2">
          {BEST_SELLER_PERIODS.map((x) => (
            <Link key={x} href={`/admin/lokali/${venueId}?period=${x}`} aria-current={x === best ? "true" : undefined} data-testid={`admin-stats-period-${x}`} className={pill(x === best)}>
              {p(`period_${x}`)}
            </Link>
          ))}
        </nav>
        {top.length === 0 ? (
          <p className={EMPTY} data-testid="admin-stats-best-empty">{p("bestEmpty")}</p>
        ) : (
          <ol className="flex flex-col divide-y rounded-2xl border bg-card px-4 text-card-foreground" data-testid="admin-stats-best-list">
            {top.map((x, i) => (
              <li key={x.productName} className="flex items-center justify-between gap-3 py-3 [overflow-wrap:anywhere]">
                <span>{i + 1}. {x.productName}</span>
                <span className="shrink-0 font-bold">{x.quantity} {p("quantity")}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <Link className={`${TEXT_LINK} self-start`} href="/admin/lokali">{t("back")}</Link>
    </div>
  );
}
