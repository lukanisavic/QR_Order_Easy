import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageGuard } from "@/components/auth/page-guard";
import { HomeSummary, HomeSummarySkeleton } from "@/components/panel/home-summary";
import { HomeTitle } from "@/components/panel/home-title";
import { BTN_LINE, PAGE } from "@/components/panel/ui";
import { HomeWeek } from "@/components/panel/week-chart";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { logout } from "@/lib/auth/logout";

export default async function Page() {
  const t = await getTranslations("Areas");
  return (
    <PageGuard area="panel">
      <main className={`${PAGE} flex flex-col gap-5`} data-area="panel">
        <Suspense fallback={<Skeleton className="h-9 w-56" />}>
          <HomeTitle />
        </Suspense>
        <Suspense fallback={<HomeSummarySkeleton />}>
          <HomeSummary />
        </Suspense>
        <Suspense fallback={<Skeleton className="h-72 w-full rounded-2xl" data-testid="home-week-loading" />}>
          <HomeWeek />
        </Suspense>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <a className="inline-flex min-h-11 items-center text-base font-semibold underline focus-visible:outline-2" href="/nalog">
            {t("changePassword")}
          </a>
          <form action={logout} className="ml-auto">
            <Button type="submit" variant="outline" className={BTN_LINE}>
              {t("logout")}
            </Button>
          </form>
        </div>
      </main>
    </PageGuard>
  );
}
