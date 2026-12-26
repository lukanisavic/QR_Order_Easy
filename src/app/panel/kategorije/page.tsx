import { Suspense } from "react";
import { PageGuard } from "@/components/auth/page-guard";
import { CategoriesSection } from "@/components/panel/categories-section";
import { PAGE } from "@/components/panel/ui";
import { Skeleton } from "@/components/ui/skeleton";

export default function Page() {
  return (
    <PageGuard area="panel">
      <main className={PAGE} data-page="kategorije">
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl" data-testid="categories-loading" />}>
          <CategoriesSection />
        </Suspense>
      </main>
    </PageGuard>
  );
}
