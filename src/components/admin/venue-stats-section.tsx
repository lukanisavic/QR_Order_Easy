import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { podgoricaDate } from "@/lib/admin/trial-expiring";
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
    return <p role="alert" className="text-destructive" data-testid="admin-stats-error">{t("loadError")}</p>;
  }
  if (!venue.data) notFound();
  const best = parseBestSellerPeriod(period);
  const res = await loadOwnerStats(supabase, venueId, podgoricaDate(new Date()), best, "week");
  if (!res.ok) {
    return <p role="alert" className="text-destructive" data-testid="admin-stats-error">{t("loadError")}</p>;
  }
  const { counts, serveMinutes, best: top } = res.data;
  const pill = (active: boolean) =>
    `rounded-md border px-3 py-1 text-sm focus-visible:outline focus-visible:outline-2 ${active ? "bg-primary text-primary-foreground" : ""}`;
  return (
    <div className="flex w-full flex-col gap-6" data-testid="admin-venue-stats" data-venue-id={venueId}>
      <h1 className="text-2xl font-semibold">{t("title", { name: venue.data.name })}</h1>

      <section aria-labelledby="admin-stats-counts" className="flex flex-col gap-2">
        <h2 id="admin-stats-counts" className="font-medium">{p("countsTitle")}</h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {([["today", counts.today], ["week", counts.week], ["month", counts.month]] as const).map(([k, n]) => (
            <div key={k} className="rounded-lg border p-3" data-testid={`admin-stats-count-${k}`}>
              <dt className="text-sm text-muted-foreground">{p(k)}</dt>
              <dd className="text-2xl font-semibold">{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="admin-stats-serve" className="flex flex-col gap-2">
        <h2 id="admin-stats-serve" className="font-medium">{p("serveTitle")}</h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {([["today", serveMinutes.today], ["week", serveMinutes.week], ["month", serveMinutes.month]] as const).map(([k, min]) => (
            <div key={k} className="rounded-lg border p-3" data-testid={`admin-stats-serve-${k}`}>
              <dt className="text-sm text-muted-foreground">{p(k)}</dt>
              <dd className="text-2xl font-semibold">{min === null ? p("serveNone") : p("serveMinutes", { minutes: min })}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="admin-stats-best" className="flex flex-col gap-2">
        <h2 id="admin-stats-best" className="font-medium">{p("bestTitle")}</h2>
        <nav aria-label={p("bestPeriodLabel")} className="flex flex-wrap gap-2">
          {BEST_SELLER_PERIODS.map((x) => (
            <Link key={x} href={`/admin/lokali/${venueId}?period=${x}`} aria-current={x === best ? "true" : undefined} data-testid={`admin-stats-period-${x}`} className={pill(x === best)}>
              {p(`period_${x}`)}
            </Link>
          ))}
        </nav>
        {top.length === 0 ? (
          <p className="text-muted-foreground" data-testid="admin-stats-best-empty">{p("bestEmpty")}</p>
        ) : (
          <ol className="flex flex-col divide-y rounded-lg border" data-testid="admin-stats-best-list">
            {top.map((x, i) => (
              <li key={x.productName} className="flex items-center justify-between gap-2 p-2">
                <span>{i + 1}. {x.productName}</span>
                <span className="font-medium">{x.quantity} {p("quantity")}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <Link className="underline" href="/admin/lokali">{t("back")}</Link>
    </div>
  );
}
