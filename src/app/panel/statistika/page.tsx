import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { OwnerStatsSection } from "@/components/panel/owner-stats-section";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page({ searchParams }: { searchParams?: Promise<{ period?: string; chart?: string }> } = {}) {
  return (
    <PageGuard area="panel">
      <main className="p-4" data-page="statistika">
        <Suspense fallback={<Skeleton className="h-24 w-full" data-testid="stats-loading" />}>
          <Stats searchParams={searchParams} />
        </Suspense>
      </main>
    </PageGuard>
  );
}

async function Stats({ searchParams }: { searchParams?: Promise<{ period?: string; chart?: string }> }) {
  const sp = (await searchParams) ?? {};
  return <OwnerStatsSection period={sp.period} chart={sp.chart} />;
}
