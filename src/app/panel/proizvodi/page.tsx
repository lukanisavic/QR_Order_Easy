import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { ProductsSection } from "@/components/panel/products-section";
import { PAGE } from "@/components/panel/ui";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page() {
  return (
    <PageGuard area="panel">
      <main className={PAGE} data-page="proizvodi">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" data-testid="products-loading" />}>
          <ProductsSection />
        </Suspense>
      </main>
    </PageGuard>
  );
}
