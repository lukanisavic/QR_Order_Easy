import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { podgoricaDate } from "@/lib/admin/trial-expiring";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { loadHomeSummary } from "@/lib/panel/home-summary";
import { createClient } from "@/lib/supabase/server";

/** Server komponenta: sažetak samo trenutnog lokala (današnje, aktivne sada, prosječno vrijeme posluženja). */
export async function HomeSummary() {
  const t = await getTranslations("PanelHome");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const res = await loadHomeSummary(supabase, access.venueId, podgoricaDate(new Date()));
  if (!res.ok) {
    return <p role="alert" className="text-destructive" data-testid="home-load-error">{t("loadError")}</p>;
  }
  const { today, active, serveMinutes } = res.data;
  const link = "rounded-md border px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2";
  return (
    <div className="flex w-full max-w-3xl flex-col gap-4" data-testid="home-summary">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border p-3" data-testid="home-today">
          <dt className="text-sm text-muted-foreground">{t("today")}</dt>
          <dd className="text-2xl font-semibold">{today}</dd>
        </div>
        <div className="rounded-lg border p-3" data-testid="home-active">
          <dt className="text-sm text-muted-foreground">{t("active")}</dt>
          <dd className="text-2xl font-semibold">{active}</dd>
        </div>
        <div className="rounded-lg border p-3" data-testid="home-serve">
          <dt className="text-sm text-muted-foreground">{t("serve")}</dt>
          <dd className="text-2xl font-semibold">{serveMinutes === null ? t("serveNone") : t("serveMinutes", { minutes: serveMinutes })}</dd>
        </div>
      </dl>
      {today === 0 && active === 0 && (
        <p className="text-muted-foreground" data-testid="home-empty">{t("empty")}</p>
      )}
      <nav aria-label={t("quickLinks")} className="flex flex-wrap gap-2">
        <Link href="/panel/porudzbine" className={link} data-testid="home-link-orders">{t("goToOrders")}</Link>
        <Link href="/panel/proizvodi" className={link} data-testid="home-link-menu">{t("goToMenu")}</Link>
      </nav>
    </div>
  );
}

export function HomeSummarySkeleton() {
  return <div className="h-24 w-full max-w-3xl animate-pulse rounded-lg bg-muted" data-testid="home-loading" />;
}
