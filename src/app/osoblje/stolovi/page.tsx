import { PageGuard } from "@/components/auth/page-guard";
import { StaffTables } from "@/components/staff/staff-tables";

// F059: pregled stolova; stanje porudžbina i poziva dolazi iz StaffOrdersProvider-a u layoutu.
export default function Page() {
  return (
    <PageGuard area="osoblje">
      <main className="flex flex-1 flex-col" data-area="osoblje" data-page="tables">
        <StaffTables />
      </main>
    </PageGuard>
  );
}
