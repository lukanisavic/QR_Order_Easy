import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PublicShell, PUBLIC_CARD, PUBLIC_TITLE } from "@/components/brand/public-shell";
import { BTN_LINE } from "@/components/panel/ui";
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
    <PublicShell>
      <section className={`${PUBLIC_CARD} text-center`} data-state="rejected">
        <h1 className={PUBLIC_TITLE}>{t("title")}</h1>
        <p className="text-lg text-muted-foreground">{t("body")}</p>
        <form action={logout}>
          <Button type="submit" variant="outline" className={`${BTN_LINE} w-full`}>
            {t("logout")}
          </Button>
        </form>
      </section>
    </PublicShell>
  );
}
