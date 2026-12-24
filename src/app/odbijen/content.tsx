import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/logout";
import { homeFor } from "@/lib/auth/roles";
import { getVenueAccess } from "@/lib/auth/venue-access.server";

/** Ekran za vlasnika čiji je zahtjev odbijen; svi ostali se šalju na svoju početnu. */
export async function OdbijenContent() {
  await connection();
  const t = await getTranslations("Rejected");
  const access = await getVenueAccess();
  if (access.kind !== "rejected" || access.role !== "owner") redirect(homeFor(access));
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <section className="flex w-full max-w-md flex-col gap-4 text-center" data-state="rejected">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("body")}</p>
        <form action={logout}>
          <Button type="submit" variant="outline">
            {t("logout")}
          </Button>
        </form>
      </section>
    </main>
  );
}
