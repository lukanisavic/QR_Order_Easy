import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { QrPdfSection } from "@/components/panel/qr-pdf-section";
import { TablesSection } from "@/components/panel/tables-section";
import { PAGE } from "@/components/panel/ui";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page() {
  return (
    <PageGuard area="panel">
      <main className={PAGE} data-page="stolovi">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" data-testid="tables-loading" />}>
          <TablesSection />
        </Suspense>
        <Suspense fallback={null}>
          <QrPdfSection />
        </Suspense>
      </main>
    </PageGuard>
  );
}
