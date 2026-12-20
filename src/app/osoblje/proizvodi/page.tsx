import { PageGuard } from "@/components/auth/page-guard";
import { StaffProducts } from "@/components/staff/staff-products";

// F061: bez route-segment konfiguracije (cacheComponents): stranica čita korisnika/kolačiće, pa je uvijek dinamička.
export default function Page() {
  return (
    <PageGuard area="osoblje">
      <main className="flex flex-1 flex-col items-center p-4 text-center" data-area="osoblje" data-page="products">
        <StaffProducts />
      </main>
    </PageGuard>
  );
}
