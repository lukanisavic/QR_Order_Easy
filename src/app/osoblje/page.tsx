import { getTranslations } from "next-intl/server";
import { PageGuard } from "@/components/auth/page-guard";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/logout";

export default async function Page() {
  const t = await getTranslations("Areas");
  const s = await getTranslations("StaffNav");
  return (
    <PageGuard area="osoblje">
      <main className="flex flex-1 flex-col items-center justify-center gap-4 p-4 text-center" data-area="osoblje">
        <h1 className="text-2xl font-semibold">{t("osoblje")}</h1>
        <p className="text-muted-foreground" data-testid="staff-empty">
          {s("emptyActive")}
        </p>
        <form action={logout}>
          <Button type="submit" variant="outline">
            {t("logout")}
          </Button>
        </form>
      </main>
    </PageGuard>
  );
}
