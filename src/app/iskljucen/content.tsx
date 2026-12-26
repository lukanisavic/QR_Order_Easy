import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PublicShell, PUBLIC_CARD, PUBLIC_TITLE } from "@/components/brand/public-shell";
import { BTN_LINE, TEXT_LINK } from "@/components/panel/ui";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/auth/logout";
import { homeFor } from "@/lib/auth/roles";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { getSiteConfig } from "@/config/site";

/** Ekran za vlasnika i zaposlene isključenog lokala; stanje se čita pri svakom zahtjevu. */
export async function IskljucenContent() {
  await connection();
  const t = await getTranslations("Disabled");
  const access = await getVenueAccess();
  if (access.kind !== "disabled") redirect(homeFor(access));
  const site = getSiteConfig();
  return (
    <PublicShell>
      <section className={`${PUBLIC_CARD} text-center`} data-state="disabled">
        <h1 className={PUBLIC_TITLE}>{t("title")}</h1>
        <p className="text-lg text-muted-foreground">{t("body")}</p>
        <ul className="flex flex-col items-center text-base [overflow-wrap:anywhere]" data-contacts>
          {site.contactEmail && (
            <li className="flex min-h-11 flex-wrap items-center justify-center gap-x-1.5">
              {t("contact")}:
              <a className={TEXT_LINK} href={`mailto:${site.contactEmail}`}>
                {site.contactEmail}
              </a>
            </li>
          )}
          {site.contactPhone && (
            <li className="flex min-h-11 flex-wrap items-center justify-center gap-x-1.5">
              {t("phone")}:
              <a className={TEXT_LINK} href={`tel:${site.contactPhone.replace(/[^\d+]/g, "")}`}>
                {site.contactPhone}
              </a>
            </li>
          )}
          {site.whatsappUrl && (
            <li className="flex min-h-11 flex-wrap items-center justify-center gap-x-1.5">
              <a className={TEXT_LINK} href={site.whatsappUrl} target="_blank" rel="noopener noreferrer">
                WhatsApp
              </a>
            </li>
          )}
          {site.instagramUrl && (
            <li className="flex min-h-11 flex-wrap items-center justify-center gap-x-1.5">
              <a className={TEXT_LINK} href={site.instagramUrl} target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
            </li>
          )}
        </ul>
        <form action={logout}>
          <Button type="submit" variant="outline" className={`${BTN_LINE} w-full`}>
            {t("logout")}
          </Button>
        </form>
      </section>
    </PublicShell>
  );
}
