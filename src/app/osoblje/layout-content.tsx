import { connection } from "next/server";
import { PanelLanguageSwitch } from "@/components/panel/language-switch";
import { StaffNav } from "@/components/staff/staff-nav";
import { requireRole } from "@/lib/auth/venue-access.server";

export async function OsobljeLayoutContent({ children }: { children: React.ReactNode }) {
  // Auth biblioteka čita Date.now(); bez connection() to je prerender upozorenje za prijavljene korisnike.
  await connection();
  await requireRole("osoblje");
  return (
    <>
      <PanelLanguageSwitch />
      <StaffNav />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </>
  );
}
