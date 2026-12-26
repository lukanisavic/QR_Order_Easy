import { getLocale, getTranslations } from "next-intl/server";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { trialState } from "@/lib/panel/trial-days";
import { createClient } from "@/lib/supabase/server";
import { reportFailure } from "@/lib/report-failure";

const BANNER = "mx-4 mt-4 rounded-2xl px-4 py-3 text-base md:mx-7";

/** Server komponenta: preostali dani probe samo za trenutni lokal; ne blokira ništa. */
export async function TrialBanner() {
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const r = await supabase.from("venues").select("status, trial_ends_at").eq("id", access.venueId).maybeSingle();
  if (r.error) reportFailure("panel: trial state load failed", r.error);
  if (r.error || !r.data) return null;
  const s = trialState(r.data.status, r.data.trial_ends_at);
  if (s.kind === "none") return null;
  const t = await getTranslations("PanelTrial");
  const locale = await getLocale();
  const plural = new Intl.PluralRules(locale);
  if (s.kind === "expired") {
    return (
      <p role="alert" className={`${BANNER} border-2 border-destructive bg-card font-semibold text-destructive`} data-testid="trial-banner" data-state="expired">
        {t("expired")}
      </p>
    );
  }
  const text = s.daysLeft === 0 ? t("lastDay") : t(`left_${plural.select(s.daysLeft)}` as "left_one", { count: s.daysLeft });
  return (
    <div
      role={s.warn ? "alert" : "status"}
      className={`${BANNER} ${s.warn ? "border-2 border-primary bg-accent font-semibold text-foreground" : "border bg-card text-muted-foreground"}`}
      data-testid="trial-banner"
      data-state={s.warn ? "warning" : "running"}
    >
      <span data-testid="trial-days-left">{text}</span>
      {s.warn ? <span data-testid="trial-warning"> {t("warning")}</span> : null}
    </div>
  );
}
