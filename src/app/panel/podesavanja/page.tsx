import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { VenueSettingsSection } from "@/components/panel/venue-settings-section";
import { PAGE } from "@/components/panel/ui";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page() {
  return (
    <PageGuard area="panel">
      <main className={PAGE} data-page="podesavanja">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" data-testid="settings-loading" />}>
          <VenueSettingsSection />
        </Suspense>
      </main>
    </PageGuard>
  );
}
