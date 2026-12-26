import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { VenueMenuSection } from "@/components/admin/venue-menu-section";
import { PAGE } from "@/components/panel/ui";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageGuard area="admin">
      <main className={`${PAGE} flex flex-1 flex-col gap-4`} data-area="admin-menu">
        <Suspense fallback={<Skeleton className="h-24 w-full" data-testid="admin-menu-loading" />}>
          <Content params={params} />
        </Suspense>
      </main>
    </PageGuard>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <VenueMenuSection venueId={id} />;
}
