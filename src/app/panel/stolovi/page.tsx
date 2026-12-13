import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { QrPdfSection } from "@/components/panel/qr-pdf-section";
import { TablesSection } from "@/components/panel/tables-section";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page() {
  return (
    <PageGuard area="panel">
      <main className="p-4" data-page="stolovi">
        <Suspense fallback={<Skeleton className="h-24 w-full" data-testid="tables-loading" />}>
          <TablesSection />
        </Suspense>
        <Suspense fallback={null}>
          <QrPdfSection />
        </Suspense>
      </main>
    </PageGuard>
  );
}
