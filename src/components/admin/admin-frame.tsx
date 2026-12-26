/** F220: okvir superadmina (AS-207, AS-192): tamnoplava traka sa logom i navigacijom, svijetla stranica. */
import { getTranslations } from "next-intl/server";
import { AdminNav } from "@/components/admin/admin-nav";
import { PanelLanguageSwitch } from "@/components/panel/language-switch";

export async function AdminFrame({ children }: { children: React.ReactNode }) {
  const t = await getTranslations("Areas");
  return (
    <div className="theme-brand flex flex-1 flex-col md:flex-row md:bg-[linear-gradient(to_right,var(--color-brand-navy)_236px,var(--color-brand-bg)_236px)]!" data-testid="admin-frame">
      <div className="on-navy flex flex-col bg-sidebar md:sticky md:top-0 md:h-dvh md:w-[236px] md:shrink-0 md:overflow-y-auto">
        <PanelLanguageSwitch />
        <AdminNav labels={{ nav: t("adminNav"), home: t("adminHome"), newVenue: t("adminNewVenue"), messages: t("adminMessages"), password: t("changePassword") }} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
