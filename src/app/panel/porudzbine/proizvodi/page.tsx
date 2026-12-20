import { PageGuard } from "@/components/auth/page-guard";
import { StaffProducts } from "@/components/staff/staff-products";

// F062: isti ekran kao u panelu osoblja, za vlasnika.
export default function Page() {
  return (
    <PageGuard area="panel">
      <main className="flex flex-1 flex-col items-center p-4 text-center" data-area="panel" data-page="products">
        <StaffProducts area="panel" />
      </main>
    </PageGuard>
  );
}
