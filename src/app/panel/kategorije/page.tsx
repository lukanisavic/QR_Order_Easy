import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { CategoriesSection } from "@/components/panel/categories-section";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page() {
  return (
    <PageGuard area="panel">
      <main className="p-4" data-page="kategorije">
        <Suspense fallback={<Skeleton className="h-24 w-full" data-testid="categories-loading" />}>
          <CategoriesSection />
        </Suspense>
      </main>
    </PageGuard>
  );
}
