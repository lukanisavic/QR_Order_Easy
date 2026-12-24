import * as Sentry from "@sentry/nextjs";
import { getLocale, getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/skeleton";
import { expiringDbFilter, expiringVenues } from "@/lib/admin/trial-expiring";
import { fetchAllVenues } from "@/lib/admin/venues";
import { requireRole } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";

export function TrialExpiringSkeleton() {
  return (
    <div className="w-full" data-testid="trial-expiring-skeleton">
      <Skeleton className="h-16 w-full" />
    </div>
  );
}

export async function TrialExpiring() {
  await requireRole("admin");
  const [t, locale, supabase] = await Promise.all([getTranslations("AdminTrialExpiring"), getLocale(), createClient()]);
  const { data, error } = await fetchAllVenues(supabase, (q) => (q as { or: (f: string) => unknown }).or(expiringDbFilter()));
  if (error) {
    Sentry.captureException(error);
    return (
      <p role="alert" data-testid="trial-expiring-error">
        {t("error")}
      </p>
    );
  }
  const list = expiringVenues(data);
  return (
    <section aria-labelledby="expiring-heading" className="w-full" data-testid="trial-expiring">
      <h2 id="expiring-heading" className="mb-2 text-lg font-semibold">
        {t("heading")} ({list.length})
      </h2>
      {list.length === 0 ? (
        <p data-testid="trial-expiring-empty">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3" data-testid="trial-expiring-item">
              <span className="font-medium">{v.name}</span>
              <span>
                {t(v.kind)}: <span data-testid="trial-expiring-date">{new Date(`${v.expiresOn}T00:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC" })}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
