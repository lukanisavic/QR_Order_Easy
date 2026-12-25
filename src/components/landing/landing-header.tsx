import { getTranslations } from "next-intl/server";
import { LANDING_NAV, LANDING_SECTIONS } from "@/lib/landing/nav";
import { LandingNav } from "./landing-nav";

/** Ljepljivo zaglavlje (AS-193). */
export async function LandingHeader() {
  const t = await getTranslations("Landing");
  return (
    <header className="sticky top-0 z-20 border-b border-brand-line bg-brand-bg">
      <LandingNav
        label={t("navLabel")}
        menuLabel={t("header.menu")}
        switchLabel={t("header.switchLanguage")}
        sections={LANDING_SECTIONS.map((s) => ({ href: s.href, label: t(`header.${s.key}`) }))}
        auth={LANDING_NAV.map((a) => ({ key: a.key, href: a.href, label: t(`nav.${a.key}`) }))}
      />
    </header>
  );
}
