import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { TrialExpiring, TrialExpiringSkeleton } from "@/components/admin/trial-expiring";
import { VenuesSection, VenuesSkeleton } from "@/components/admin/venues-section";
import { Button } from "@/components/ui/button";
import { parseSearchParam } from "@/lib/admin/venues";
import { logout } from "@/lib/auth/logout";

export default async function Page({ searchParams }: { searchParams?: Promise<{ q?: string | string[] }> } = {}) {
  const t = await getTranslations("Areas");
  const query = parseSearchParam((await searchParams)?.q);
  return (
    <main className="flex flex-1 flex-col items-center gap-4 p-4" data-area="admin">
      <h1 className="text-2xl font-semibold">{t("admin")}</h1>
      <Suspense fallback={<TrialExpiringSkeleton />}>
        <TrialExpiring />
      </Suspense>
      <Suspense fallback={<VenuesSkeleton />}>
        <VenuesSection query={query} />
      </Suspense>
      <a className="underline" href="/nalog">
        {t("changePassword")}
      </a>
      <form action={logout}>
        <Button type="submit" variant="outline">
          {t("logout")}
        </Button>
      </form>
    </main>
  );
}
