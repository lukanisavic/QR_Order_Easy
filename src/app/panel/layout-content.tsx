import { connection } from "next/server";
import { OwnerFrame } from "@/components/panel/owner-frame";
import { TrialBanner } from "@/components/panel/trial-banner";
import { requireRole } from "@/lib/auth/venue-access.server";

export async function PanelLayoutContent({ children }: { children: React.ReactNode }) {
  // Auth biblioteka čita Date.now(); bez connection() to je prerender upozorenje za prijavljene korisnike.
  await connection();
  const access = await requireRole("panel");
  return OwnerFrame({ venueId: access?.kind === "allowed" ? access.venueId : undefined, banner: <TrialBanner />, children });
}
