import { getTranslations } from "next-intl/server";
import { PageGuard } from "@/components/auth/page-guard";
import { ActiveOrders } from "@/components/staff/active-orders";
import { PAGE_TITLE, PLAIN_BUTTON } from "@/components/staff/ui";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/logout";

export default async function Page() {
  const t = await getTranslations("StaffOrders");
  const ta = await getTranslations("Areas");
  return (
    <PageGuard area="osoblje">
      <main className="flex flex-1 flex-col" data-area="osoblje">
        <h1 className={`${PAGE_TITLE} px-4 pt-4 md:px-7`}>{t("title")}</h1>
        <ActiveOrders />
        <form action={logout} className="px-4 pb-6 md:px-7">
          <Button type="submit" variant="outline" className={`h-auto ${PLAIN_BUTTON}`}>
            {ta("logout")}
          </Button>
        </form>
      </main>
    </PageGuard>
  );
}
