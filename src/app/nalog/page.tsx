import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Toaster } from "@/components/ui/sonner";
import { homeFor } from "@/lib/auth/roles";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { PasswordForm } from "./password-form";

export async function generateMetadata() {
  const t = await getTranslations("Account");
  return { title: t("title") };
}

/** Zajednički nalog za sve uloge (vlasnik, osoblje, superadmin). Samo prijavljeni sa dozvoljenim pristupom. */
export default async function NalogPage() {
  const t = await getTranslations("Account");
  const access = await getVenueAccess();
  if (access.kind !== "superadmin" && access.kind !== "allowed") redirect(homeFor(access));
  return (
    <main className="flex flex-1 items-center justify-center p-4" data-page="nalog">
      <section className="flex w-full max-w-sm flex-col gap-4">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <h2 className="text-muted-foreground">{t("subtitle")}</h2>
        <PasswordForm />
        <a className="text-sm underline" href={homeFor(access)}>
          {t("back")}
        </a>
      </section>
      <Toaster />
    </main>
  );
}
