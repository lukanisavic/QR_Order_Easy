import { PageGuard } from "@/components/auth/page-guard";
import { StaffHistory } from "@/components/staff/staff-history";

// F060: bez route-segment konfiguracije (cacheComponents): stranica čita korisnika/kolačiće, pa je uvijek dinamička i bez keša rutera.

export default function Page() {
  return (
    <PageGuard area="osoblje">
      <main className="flex flex-1 flex-col items-center p-4 text-center" data-area="osoblje" data-page="history">
        <StaffHistory />
      </main>
    </PageGuard>
  );
}
