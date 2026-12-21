import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { VenueSettingsSection } from "@/components/panel/venue-settings-section";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page() {
  return (
    <PageGuard area="panel">
      <main className="p-4" data-page="podesavanja">
        <Suspense fallback={<Skeleton className="h-24 w-full" data-testid="settings-loading" />}>
          <VenueSettingsSection />
        </Suspense>
      </main>
    </PageGuard>
  );
}
