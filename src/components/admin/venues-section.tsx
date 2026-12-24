import * as Sentry from "@sentry/nextjs";
import { getLocale, getTranslations } from "next-intl/server";
import { changeVenuePlanAction, decideVenueAction } from "@/app/admin/lokali/[id]/actions";
import { VenueActions } from "@/components/admin/venue-actions";
import { VenuePlanActions } from "@/components/admin/venue-plan-actions";
import { VenueCard } from "@/components/admin/venue-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchAllVenues, filterVenuesByName, paginate, splitVenues, type VenueRow } from "@/lib/admin/venues";
import { podgoricaDate } from "@/lib/admin/trial-expiring";
import { requireRole } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

export function VenuesSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="venues-skeleton">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-28 w-full" />
      ))}
    </div>
  );
}

export async function VenuesSection({ query, page = 1 }: { query: string; page?: number }) {
  // Dodatna provjera uloge na serveru (RLS ionako vraća sve samo superadminu).
  await requireRole("admin");
  const [t, locale, supabase] = await Promise.all([getTranslations("AdminVenues"), getLocale(), createClient()]);
  const { data, error } = await fetchAllVenues(supabase);
  if (error) {
    Sentry.captureException(error);
    return (
      <p role="alert" data-testid="venues-error">
        {t("error")}
      </p>
    );
  }
  const all = data;
  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(locale, { timeZone: "Europe/Podgorica" }) : null;
  const { pending, others: allOthers } = splitVenues(filterVenuesByName(all, query));
  const paged = paginate(allOthers, page);
  const others = paged.items;
  const pageHref = (n: number) => `?${new URLSearchParams({ ...(query ? { q: query } : {}), ...(n > 1 ? { page: String(n) } : {}) }).toString()}`;
  const card = (v: VenueRow) => (
    <VenueCard
      key={v.id}
      venue={v}
      actions={
        <>
          {v.status === "pending" ? (
            <VenueActions venueId={v.id} venueName={v.name} decide={decideVenueAction} />
          ) : v.status === "trial" || v.status === "active" || v.status === "disabled" ? (
            <VenuePlanActions venueId={v.id} venueName={v.name} status={v.status} paidUntil={v.paid_until} change={changeVenuePlanAction} />
          ) : null}
          <a className="underline" href={`/admin/lokali/${v.id}/lozinka`} data-testid="venue-reset-password-link">
            {t("resetPassword")}
          </a>
          <a className="underline" href={`/admin/lokali/${v.id}`} data-testid="venue-stats-link">
            {t("viewStats")}
          </a>
          <a className="underline" href={`/admin/lokali/${v.id}/meni`} data-testid="venue-menu-link">
            {t("editMenu")}
          </a>
        </>
      }
      labels={{
        status: t(`status.${v.status}`),
        trialEnds: t("trialEnds"),
        trialEndsValue: fmt(v.trial_ends_at),
        noTrial: t("noTrial"),
        paidUntil: t("paidUntil"),
        paidUntilValue: v.paid_until ? new Date(`${v.paid_until}T00:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC" }) : null,
        paidExpired: v.status === "active" && v.paid_until && v.paid_until < podgoricaDate(new Date()) ? t("paidExpired") : null,
        pendingFlag: v.status === "pending" ? t("pendingFlag") : null,
      }}
    />
  );
  return (
    <div className="flex w-full flex-col gap-6">
      <form method="get" role="search" className="flex gap-2" data-testid="venues-search">
        <label htmlFor="venue-search" className="sr-only">
          {t("searchLabel")}
        </label>
        <Input id="venue-search" name="q" defaultValue={query} placeholder={t("searchPlaceholder")} maxLength={100} />
        <Button type="submit">{t("searchButton")}</Button>
      </form>
      {all.length === 0 ? (
        <p data-testid="venues-empty">{t("empty")}</p>
      ) : pending.length + allOthers.length === 0 ? (
        <p data-testid="venues-no-results">{t("noResults")}</p>
      ) : (
        <>
          {pending.length > 0 ? (
            <section aria-labelledby="pending-heading" data-testid="venues-pending">
              <h2 id="pending-heading" className="mb-2 text-lg font-semibold">
                {t("pendingHeading")} ({pending.length})
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{pending.map(card)}</div>
            </section>
          ) : null}
          {others.length > 0 ? (
            <section aria-labelledby="all-heading" data-testid="venues-all">
              <h2 id="all-heading" className="mb-2 text-lg font-semibold">
                {t("allHeading")}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{others.map(card)}</div>
              {paged.pages > 1 ? (
                <nav className="mt-3 flex items-center gap-4" aria-label={t("pagination")} data-testid="venues-pager">
                  {paged.page > 1 ? (
                    <a className="underline" href={pageHref(paged.page - 1)} data-testid="venues-prev">
                      {t("prev")}
                    </a>
                  ) : null}
                  <span data-testid="venues-page">
                    {paged.page} / {paged.pages}
                  </span>
                  {paged.page < paged.pages ? (
                    <a className="underline" href={pageHref(paged.page + 1)} data-testid="venues-next">
                      {t("next")}
                    </a>
                  ) : null}
                </nav>
              ) : null}
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
