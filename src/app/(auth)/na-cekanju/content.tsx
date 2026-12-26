import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PublicShell, PUBLIC_CARD, PUBLIC_TITLE } from "@/components/brand/public-shell";
import { BTN_LINE } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { logout } from "@/lib/auth/logout";
import { homeFor } from "@/lib/auth/roles";

export async function NaCekanjuContent() {
  await connection();
  const t = await getTranslations("Pending");
  const access = await getVenueAccess();
  if (access.kind === "anonymous" || access.kind === "no-profile") redirect("/prijava");
  if (access.kind === "disabled") redirect("/iskljucen");
  if (access.kind === "allowed" || access.kind === "superadmin") redirect(homeFor(access));
  if (access.kind === "rejected" && access.role === "owner") redirect("/odbijen");

  const state = access.kind; // pending | rejected
  const isStaff = access.role === "staff";
  return (
    <PublicShell>
      <section className={`${PUBLIC_CARD} text-center`} data-state={state} data-audience={isStaff ? "staff" : "owner"}>
        <h1 className={PUBLIC_TITLE}>{t(isStaff ? "staffTitle" : `${state}Title`)}</h1>
        <p className="text-lg text-muted-foreground">{t(isStaff ? "staffBody" : `${state}Body`)}</p>
        <form action={logout}>
          <Button type="submit" variant="outline" className={`${BTN_LINE} w-full`}>
            {t("logout")}
          </Button>
        </form>
      </section>
    </PublicShell>
  );
}
