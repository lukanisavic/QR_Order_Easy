import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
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
    <main className="flex flex-1 items-center justify-center p-4">
      <section className="flex w-full max-w-md flex-col gap-4 text-center" data-state={state} data-audience={isStaff ? "staff" : "owner"}>
        <h1 className="text-2xl font-semibold">{t(isStaff ? "staffTitle" : `${state}Title`)}</h1>
        <p className="text-muted-foreground">{t(isStaff ? "staffBody" : `${state}Body`)}</p>
        <form action={logout}>
          <Button type="submit" variant="outline">
            {t("logout")}
          </Button>
        </form>
      </section>
    </main>
  );
}
