import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/logout";
import { homeFor } from "@/lib/auth/roles";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { siteConfig } from "@/config/site";

export async function generateMetadata() {
  const t = await getTranslations("Disabled");
  return { title: t("title") };
}

/** Ekran za vlasnika i zaposlene isključenog lokala; stanje se čita pri svakom zahtjevu. */
export default async function IskljucenPage() {
  const t = await getTranslations("Disabled");
  const access = await getVenueAccess();
  if (access.kind !== "disabled") redirect(homeFor(access));
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <section className="flex w-full max-w-md flex-col gap-4 text-center" data-state="disabled">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("body")}</p>
        <p>
          {t("contact")}:{" "}
          <a className="underline" href={`mailto:${siteConfig.contactEmail}`}>
            {siteConfig.contactEmail}
          </a>
        </p>
        <form action={logout}>
          <Button type="submit" variant="outline">
            {t("logout")}
          </Button>
        </form>
      </section>
    </main>
  );
}
