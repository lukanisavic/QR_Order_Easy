import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { VenueStatsSection } from "@/components/admin/venue-stats-section";
import { PAGE } from "@/components/panel/ui";
import { Skeleton } from "@/components/ui/skeleton";

type Params = Promise<{ id: string }>;
type Search = Promise<{ period?: string }>;

export default function Page({ params, searchParams }: { params: Params; searchParams?: Search }) {
  return (
    <PageGuard area="admin">
      <main className={`${PAGE} flex flex-1 flex-col gap-4`} data-area="admin-venue-stats">
        <Suspense fallback={<Skeleton className="h-24 w-full" data-testid="admin-stats-loading" />}>
          <Content params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </PageGuard>
  );
}

async function Content({ params, searchParams }: { params: Params; searchParams?: Search }) {
  const { id } = await params;
  const sp = (await searchParams) ?? {};
  return <VenueStatsSection venueId={id} period={sp.period} />;
}
