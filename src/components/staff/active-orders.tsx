import * as Sentry from "@sentry/nextjs";
import { requireRole } from "@/lib/auth/venue-access.server";
import { createClient } from "@/lib/supabase/server";
import { fetchActiveOrders } from "@/lib/staff/orders-query";
import type { StaffOrder } from "@/lib/staff/orders";
import { OrderBoard } from "./order-board";

/** Server komponenta: provjera uloge i lokala, početno učitavanje (RLS + filter po lokalu). */
export async function ActiveOrders() {
  const access = await requireRole("osoblje");
  if (access.kind !== "allowed") return null;
  let initial: StaffOrder[] | null = null;
  try {
    initial = await fetchActiveOrders(await createClient(), access.venueId);
  } catch (e) {
    Sentry.captureException(e);
  }
  return <OrderBoard venueId={access.venueId} initialOrders={initial} />;
}
