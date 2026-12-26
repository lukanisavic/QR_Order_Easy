import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CARD, ERROR_BOX } from "@/components/panel/ui";
import { podgoricaDate } from "@/lib/admin/trial-expiring";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { loadHomeSummary } from "@/lib/panel/home-summary";
import { createClient } from "@/lib/supabase/server";

/** Server komponenta: sažetak samo trenutnog lokala (današnje, aktivne sada, prosječno vrijeme posluženja). */
const link = "inline-flex min-h-12 items-center justify-center rounded-xl px-5 text-base focus-visible:outline-2";

export async function HomeSummary() {
  const t = await getTranslations("PanelHome");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const res = await loadHomeSummary(supabase, access.venueId, podgoricaDate(new Date()));
  if (!res.ok) {
    return <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="home-load-error">{t("loadError")}</p>;
  }
  const { today, active, serveMinutes } = res.data;
  const stat = "min-w-0 flex-[1_1_190px]";
  const value = "mt-0.5 text-[46px] leading-tight font-bold tracking-tight tabular-nums";
  return (
    <div className={`${CARD} flex w-full flex-col gap-4 p-5 md:px-6`} data-testid="home-summary">
      <dl className="flex flex-wrap gap-x-6 gap-y-4">
        <div className={stat} data-testid="home-today">
          <dt className="text-[17px] text-muted-foreground">{t("today")}</dt>
          <dd className={value}>{today}</dd>
        </div>
        <div className={stat} data-testid="home-active">
          <dt className="text-[17px] text-muted-foreground">{t("active")}</dt>
          <dd className={value}>{active}</dd>
        </div>
        <div className={stat} data-testid="home-serve">
          <dt className="text-[17px] text-muted-foreground">{t("serve")}</dt>
          <dd className={value}>{serveMinutes === null ? t("serveNone") : t("serveMinutes", { minutes: serveMinutes })}</dd>
        </div>
      </dl>
      {today === 0 && active === 0 && (
        <p className="text-base text-muted-foreground" data-testid="home-empty">{t("empty")}</p>
      )}
      <nav aria-label={t("quickLinks")} className="flex flex-wrap gap-3 border-t pt-4">
        <Link href="/panel/porudzbine" className={`${link} bg-primary font-bold text-primary-foreground hover:bg-primary/80`} data-testid="home-link-orders">{t("goToOrders")}</Link>
        <Link href="/panel/proizvodi" className={`${link} border-[1.5px] border-input bg-card font-semibold hover:bg-muted`} data-testid="home-link-menu">{t("goToMenu")}</Link>
      </nav>
    </div>
  );
}

export function HomeSummarySkeleton() {
  return <div className="h-52 w-full animate-pulse rounded-2xl bg-muted" data-testid="home-loading" />;
}
