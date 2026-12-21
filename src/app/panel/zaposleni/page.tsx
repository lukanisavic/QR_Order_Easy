import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { StaffSection } from "@/components/panel/staff-section";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page() {
  return (
    <PageGuard area="panel">
      <main className="p-4" data-page="zaposleni">
        <Suspense fallback={<Skeleton className="h-24 w-full" data-testid="staff-loading" />}>
          <StaffSection />
        </Suspense>
      </main>
    </PageGuard>
  );
}
