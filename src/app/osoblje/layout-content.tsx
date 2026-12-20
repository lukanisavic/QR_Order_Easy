import { connection } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { PanelLanguageSwitch } from "@/components/panel/language-switch";
import { SoundControl } from "@/components/staff/sound-control";
import { StaffNav } from "@/components/staff/staff-nav";
import { StaffOrdersProvider } from "@/components/staff/staff-orders-provider";
import { requireRole } from "@/lib/auth/venue-access.server";
import { fetchActiveOrders } from "@/lib/staff/orders-query";
import { fetchOpenRequests } from "@/lib/staff/requests-query";
import type { StaffRequest } from "@/lib/staff/requests";
import type { StaffOrder } from "@/lib/staff/orders";
import { createClient } from "@/lib/supabase/server";

export async function OsobljeLayoutContent({ children }: { children: React.ReactNode }) {
  // Auth biblioteka čita Date.now(); bez connection() to je prerender upozorenje za prijavljene korisnike.
  await connection();
  const access = await requireRole("osoblje");
  const shell = (
    <>
      <PanelLanguageSwitch />
      <StaffNav />
      <SoundControl />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </>
  );
  if (access.kind !== "allowed") return shell;
  // Jedna zajednička pretplata za sve tabove: provider živi u layoutu pa preživi promjenu taba (i zvuk).
  let initial: StaffOrder[] | null = null;
  try {
    initial = await fetchActiveOrders(await createClient(), access.venueId);
  } catch (e) {
    Sentry.captureException(e);
  }
  let initialRequests: StaffRequest[] | null = null;
  try {
    initialRequests = await fetchOpenRequests(await createClient(), access.venueId);
  } catch (e) {
    Sentry.captureException(e);
  }
  return (
    <StaffOrdersProvider venueId={access.venueId} initialOrders={initial} initialRequests={initialRequests}>
      {shell}
    </StaffOrdersProvider>
  );
}
