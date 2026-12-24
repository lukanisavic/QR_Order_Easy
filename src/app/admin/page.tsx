import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageGuard } from "@/components/auth/page-guard";
import { GlobalStats, GlobalStatsSkeleton } from "@/components/admin/global-stats";
import { TrialExpiring, TrialExpiringSkeleton } from "@/components/admin/trial-expiring";
import { VenuesSection, VenuesSkeleton } from "@/components/admin/venues-section";
import { Button } from "@/components/ui/button";
import { parsePageParam, parseSearchParam } from "@/lib/admin/venues";
import { logout } from "@/lib/auth/logout";

type SearchParams = Promise<{ q?: string | string[]; page?: string | string[] }> | undefined;

// searchParams se čita tek unutar Suspense granice (inače prerender upozorenje o URL podacima).
async function VenuesFromQuery({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return <VenuesSection query={parseSearchParam(params?.q)} page={parsePageParam(params?.page)} />;
}

export default async function Page({ searchParams }: { searchParams?: SearchParams } = {}) {
  const t = await getTranslations("Areas");
  return (
    <PageGuard area="admin">
      <main className="flex flex-1 flex-col items-center gap-4 p-4" data-area="admin">
        <h1 className="text-2xl font-semibold">{t("admin")}</h1>
        <Suspense fallback={<GlobalStatsSkeleton />}>
          <GlobalStats />
        </Suspense>
        <Suspense fallback={<TrialExpiringSkeleton />}>
          <TrialExpiring />
        </Suspense>
        <Suspense fallback={<VenuesSkeleton />}>
          <VenuesFromQuery searchParams={searchParams} />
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
    </PageGuard>
  );
}
