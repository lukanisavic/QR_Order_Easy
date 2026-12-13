import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { ProductsSection } from "@/components/panel/products-section";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page() {
  return (
    <PageGuard area="panel">
      <main className="p-4" data-page="proizvodi">
        <Suspense fallback={<Skeleton className="h-24 w-full" data-testid="products-loading" />}>
          <ProductsSection />
        </Suspense>
      </main>
    </PageGuard>
  );
}
