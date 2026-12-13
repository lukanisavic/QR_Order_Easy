import { PanelLanguageSwitch } from "@/components/panel/language-switch";
import { requireRole } from "@/lib/auth/venue-access.server";

export async function PanelLayoutContent({ children }: { children: React.ReactNode }) {
  await requireRole("panel");
  return (
    <>
      <PanelLanguageSwitch />
      {children}
    </>
  );
}
