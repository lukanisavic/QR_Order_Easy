import { PanelLanguageSwitch } from "@/components/panel/language-switch";
import { requireRole } from "@/lib/auth/venue-access.server";

export async function OsobljeLayoutContent({ children }: { children: React.ReactNode }) {
  await requireRole("osoblje");
  return (
    <>
      <PanelLanguageSwitch />
      {children}
    </>
  );
}
