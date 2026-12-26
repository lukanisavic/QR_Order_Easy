import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { CARD, ERROR_BOX, SECTION_TITLE } from "@/components/panel/ui";
import { podgoricaDate } from "@/lib/admin/trial-expiring";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { loadHomeWeek } from "@/lib/panel/home-week";
import { createClient } from "@/lib/supabase/server";

/** Visina najvišeg stuba u px (broj i dan stoje iznad i ispod). */
const BAR_MAX = 190;

/** F219: „Porudžbine ove sedmice“ i „Najprodavanije danas“ (design/Vlasnik.dc.html). Danas je narandžast i označen riječju. */
export async function HomeWeek() {
  const t = await getTranslations("PanelHome");
  const access = await getVenueAccess();
  if (access.kind !== "allowed") return null;
  const supabase = await createClient();
  const today = podgoricaDate(new Date());
  const res = await loadHomeWeek(supabase, access.venueId, today);
  if (!res.ok) {
    return (
      <p role="alert" className={`${ERROR_BOX} text-destructive`} data-testid="home-week-error">
        {t("weekError")}
      </p>
    );
  }
  const { days, best } = res.data;
  const max = Math.max(1, ...days.map((d) => d.orders ?? 0));
  const empty = days.every((d) => !d.orders);
  return (
    <div className="flex flex-wrap gap-5" data-testid="home-week">
      <section aria-labelledby="home-week-title" className={`${CARD} min-w-0 flex-[3_1_420px] p-5 md:px-6`}>
        <h2 id="home-week-title" className={SECTION_TITLE}>
          {t("weekTitle")}
        </h2>
        {empty ? (
          <p className="mt-4 rounded-xl border border-dashed border-input px-4 py-10 text-center text-[17px] text-muted-foreground" data-testid="home-week-empty">
            {t("weekEmpty")}
          </p>
        ) : (
          <ul className="mt-5 grid grid-cols-7 items-end gap-1.5 sm:gap-3">
            {days.map((d, i) => {
              const now = d.day === today;
              const name = t(`day${i + 1}` as "day1");
              return (
                <li key={d.day} className="flex min-w-0 flex-col items-center justify-end gap-1.5" data-testid="home-week-day" data-today={now || undefined}>
                  {d.orders !== null && <span className="sr-only">{t("weekDay", { day: now ? `${name} (${t("weekToday")})` : name, count: d.orders })}</span>}
                  <span aria-hidden="true" className="text-base font-bold tabular-nums">
                    {d.orders ?? ""}
                  </span>
                  <span aria-hidden="true" className={`w-full max-w-14 rounded-t-lg ${now ? "bg-primary" : "bg-foreground"}`} style={{ height: d.orders ? Math.max(6, (d.orders / max) * BAR_MAX) : 2 }} />
                  <span aria-hidden="true" className={`text-[15px] ${now ? "font-bold" : d.orders === null ? "text-muted-foreground" : ""}`}>
                    {name}
                  </span>
                  <span aria-hidden="true" className="h-4 text-[13px] leading-4 font-semibold">
                    {now ? t("weekToday") : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section aria-labelledby="home-best-title" className={`${CARD} min-w-0 flex-[2_1_260px] p-5 md:px-6`}>
        <h2 id="home-best-title" className={SECTION_TITLE}>
          {t("bestTitle")}
        </h2>
        {best.length === 0 ? (
          <p className="mt-3 text-[17px] text-muted-foreground" data-testid="home-best-empty">
            {t("bestEmpty")}
          </p>
        ) : (
          <ol className="mt-1 divide-y" data-testid="home-best-list">
            {best.map((p) => (
              <li key={p.productName} className="flex items-baseline justify-between gap-3 py-3 text-lg">
                <span className="min-w-0 [overflow-wrap:anywhere]">{p.productName}</span>
                <b className="shrink-0 font-bold tabular-nums">
                  {p.quantity} {t("quantity")}
                </b>
              </li>
            ))}
          </ol>
        )}
        <Link href="/panel/statistika" className="mt-2 inline-flex min-h-11 items-center text-base font-semibold underline focus-visible:outline-2">
          {t("stats")}
        </Link>
      </section>
    </div>
  );
}
