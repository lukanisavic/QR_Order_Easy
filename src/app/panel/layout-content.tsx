import { connection } from "next/server";
import { PanelLanguageSwitch } from "@/components/panel/language-switch";
import { requireRole } from "@/lib/auth/venue-access.server";

export async function PanelLayoutContent({ children }: { children: React.ReactNode }) {
  // Auth biblioteka čita Date.now(); bez connection() to je prerender upozorenje za prijavljene korisnike.
  await connection();
  await requireRole("panel");
  return (
    <>
      <PanelLanguageSwitch />
      {children}
    </>
  );
}
