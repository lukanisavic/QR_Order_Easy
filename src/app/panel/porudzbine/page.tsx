import { PageGuard } from "@/components/auth/page-guard";
import { ActiveOrders } from "@/components/staff/active-orders";

// F062: aktivne porudžbine vlasnika (iste komponente kao osoblje, sa imenom ko je prihvatio).
export default function Page() {
  return (
    <PageGuard area="panel">
      <main className="flex flex-1 flex-col items-center p-4 text-center" data-area="panel" data-page="orders">
        <ActiveOrders area="panel" />
      </main>
    </PageGuard>
  );
}
