import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/logout";
import { homeFor } from "@/lib/auth/roles";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { getSiteConfig } from "@/config/site";

export async function generateMetadata() {
  const t = await getTranslations("Disabled");
  return { title: t("title") };
}

/** Ekran za vlasnika i zaposlene isključenog lokala; stanje se čita pri svakom zahtjevu. */
export default async function IskljucenPage() {
  const t = await getTranslations("Disabled");
  const access = await getVenueAccess();
  if (access.kind !== "disabled") redirect(homeFor(access));
  const site = getSiteConfig();
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <section className="flex w-full max-w-md flex-col gap-4 text-center" data-state="disabled">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("body")}</p>
        <ul className="flex flex-col gap-1" data-contacts>
          {site.contactEmail && (
            <li>
              {t("contact")}:{" "}
              <a className="underline" href={`mailto:${site.contactEmail}`}>
                {site.contactEmail}
              </a>
            </li>
          )}
          {site.contactPhone && (
            <li>
              {t("phone")}:{" "}
              <a className="underline" href={`tel:${site.contactPhone.replace(/[^\d+]/g, "")}`}>
                {site.contactPhone}
              </a>
            </li>
          )}
          {site.whatsappUrl && (
            <li>
              <a className="underline" href={site.whatsappUrl} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
            </li>
          )}
          {site.viberUrl && (
            <li>
              <a className="underline" href={site.viberUrl}>
                Viber
              </a>
            </li>
          )}
          {site.instagramUrl && (
            <li>
              <a className="underline" href={site.instagramUrl} target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
            </li>
          )}
        </ul>
        <form action={logout}>
          <Button type="submit" variant="outline">
            {t("logout")}
          </Button>
        </form>
      </section>
    </main>
  );
}
