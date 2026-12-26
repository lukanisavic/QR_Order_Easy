import * as Sentry from "@sentry/nextjs";
import { ACTIVE_STATUSES } from "@/lib/staff/orders";
import { createClient } from "@/lib/supabase/server";

/** F219: broj aktivnih porudžbina lokala za bočnu traku (isti upit kao sažetak). Greška ne ruši panel. */
export async function fetchActiveOrderCount(venueId: string): Promise<number> {
  try {
    const supabase = await createClient();
    const r = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", venueId).in("status", [...ACTIVE_STATUSES]);
    if (r.error) throw r.error;
    return r.count ?? 0;
  } catch (e) {
    Sentry.captureException(e);
    return 0;
  }
}
