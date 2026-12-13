import { PageGuard } from "@/components/auth/page-guard";

export default function Page() {
  return (
    <PageGuard area="panel">
      <main className="p-4" data-page="podesavanja" />
    </PageGuard>
  );
}
