import { getTranslations } from "next-intl/server";
import { PageGuard } from "@/components/auth/page-guard";
import { ActiveOrders } from "@/components/staff/active-orders";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/logout";

export default async function Page() {
  const t = await getTranslations("Areas");
  return (
    <PageGuard area="osoblje">
      <main className="flex flex-1 flex-col items-center gap-4 p-4 text-center" data-area="osoblje">
        <h1 className="text-2xl font-semibold">{t("osoblje")}</h1>
        <ActiveOrders />
        <form action={logout}>
          <Button type="submit" variant="outline">
            {t("logout")}
          </Button>
        </form>
      </main>
    </PageGuard>
  );
}
