import { connection } from "next/server";
import { PanelLanguageSwitch } from "@/components/panel/language-switch";
import { PanelSidebar } from "@/components/panel/sidebar";
import { TrialBanner } from "@/components/panel/trial-banner";
import { requireRole } from "@/lib/auth/venue-access.server";

export async function PanelLayoutContent({ children }: { children: React.ReactNode }) {
  // Auth biblioteka čita Date.now(); bez connection() to je prerender upozorenje za prijavljene korisnike.
  await connection();
  await requireRole("panel");
  return (
    <>
      <PanelLanguageSwitch />
      <div className="flex flex-1 flex-col md:flex-row">
        <PanelSidebar />
        <div className="flex flex-1 flex-col">
          <TrialBanner />
          {children}
        </div>
      </div>
    </>
  );
}
