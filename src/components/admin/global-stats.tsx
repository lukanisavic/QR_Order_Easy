import { getTranslations } from "next-intl/server";
import { CARD, EMPTY, ERROR_BOX } from "@/components/panel/ui";
import { Skeleton } from "@/components/ui/skeleton";
import { parsePlatformStats, VENUE_STATUSES } from "@/lib/admin/platform-stats";
import { requireRole } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

export function GlobalStatsSkeleton() {
  return (
    <div className="w-full" data-testid="global-stats-skeleton">
      <Skeleton className="h-24 w-full rounded-2xl" />
    </div>
  );
}

/** Server komponenta: zbirna statistika platforme (jedan RPC nad dnevnim tabelama; samo superadmin). */
export async function GlobalStats() {
  await requireRole("admin");
  const [t, supabase] = await Promise.all([getTranslations("AdminGlobalStats"), createClient()]);
  const { data, error } = await supabase.rpc("admin_platform_stats");
  const stats = error ? null : parsePlatformStats(data);
  if (error || !stats) {
    reportFailure("admin: global stats failed", error);
    return (
      <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="global-stats-error">
        {t("loadError")}
      </p>
    );
  }
  return (
    <section aria-labelledby="global-stats-heading" className="flex w-full flex-col gap-3" data-testid="global-stats">
      <h2 id="global-stats-heading" className="text-xl font-bold">{t("title")}</h2>
      {stats.venuesTotal === 0 ? (
        <p className={EMPTY} data-testid="global-stats-empty">{t("empty")}</p>
      ) : (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label={t("venuesByStatus")}>
          {VENUE_STATUSES.map((s) => (
            <div key={s} className={CARD} data-testid={`global-stats-status-${s}`}>
              <dt className="text-base text-muted-foreground">{t(`status_${s}`)}</dt>
              <dd className="text-3xl font-bold tabular-nums">{stats.venuesByStatus[s]}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className={CARD} data-testid="global-stats-orders">
        <p className="text-base text-muted-foreground">{t("ordersTotal")}</p>
        <p className="text-3xl font-bold tabular-nums">{stats.ordersTotal}</p>
      </div>
    </section>
  );
}
