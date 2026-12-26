import * as Sentry from "@sentry/nextjs";
import { SoundControl } from "@/components/staff/sound-control";
import { StaffFrame } from "@/components/staff/staff-frame";
import { StaffNav } from "@/components/staff/staff-nav";
import { RealtimeMarker, StaffOrdersProvider } from "@/components/staff/staff-orders-provider";
import type { Area } from "@/lib/auth/roles";
import { fetchStaffIdentity } from "@/lib/staff/identity";
import { requireRole } from "@/lib/auth/venue-access.server";
import { fetchActiveOrders } from "@/lib/staff/orders-query";
import { fetchOpenRequests } from "@/lib/staff/requests-query";
import type { StaffRequest } from "@/lib/staff/requests";
import type { StaffOrder } from "@/lib/staff/orders";
import { createClient } from "@/lib/supabase/server";

/**
 * Zajednička ljuska ekrana osoblja: tabovi, kontrola zvuka i JEDAN StaffOrdersProvider (jedna Realtime pretplata, jedan zvuk)
 * koji preživljava promjenu taba. Koriste je /osoblje (area "osoblje") i /panel/porudzbine (area "panel", F062: vlasnik).
 * Vlasnik već ima jezik i „Moj nalog“ u svom panelu, pa ih ljuska za njega ne dupla.
 */
export async function StaffShell({ area, base, children }: { area: Area; base: string; children: React.ReactNode }) {
  const access = await requireRole(area);
  const owner = area === "panel";
  // Vlasnik ostaje u svom panelu (zaglavlje, bočni meni, jezik); osoblje dobija svoj okvir (F218).
  const identity = !owner && access.kind === "allowed" ? await fetchStaffIdentity() : null;
  const content = (
    <>
      <SoundControl floating={!owner} />
      <RealtimeMarker />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </>
  );
  const shell = owner ? (
    <>
      <StaffNav base={base} showAccount={false} />
      {content}
    </>
  ) : (
    <StaffFrame identity={identity}>{content}</StaffFrame>
  );
  if (access.kind !== "allowed") return shell;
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
