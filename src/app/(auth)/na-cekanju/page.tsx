import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { logout } from "@/lib/auth/logout";

export async function generateMetadata() {
  const t = await getTranslations("Pending");
  return { title: t("pendingTitle") };
}

export default async function NaCekanjuPage() {
  const t = await getTranslations("Pending");
  const access = await getVenueAccess();
  if (access.kind === "anonymous" || access.kind === "no-profile") redirect("/prijava");
  if (access.kind === "disabled") redirect("/iskljucen");
  if (access.kind === "allowed" || access.kind === "superadmin") redirect("/panel");

  const state = access.kind; // pending | rejected
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <section className="flex w-full max-w-md flex-col gap-4 text-center" data-state={state}>
        <h1 className="text-2xl font-semibold">{t(`${state}Title`)}</h1>
        <p className="text-muted-foreground">{t(`${state}Body`)}</p>
        <form action={logout}>
          <Button type="submit" variant="outline">
            {t("logout")}
          </Button>
        </form>
      </section>
    </main>
  );
}
