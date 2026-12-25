import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { reportFailure } from "@/lib/report-failure";
import { ACTIVE_STATUSES } from "@/lib/staff/orders";
import { loadOwnerStats } from "@/lib/stats/owner-load";

export type HomeSummary = { today: number; active: number; serveMinutes: number | null };

/** Sažetak za početnu stranicu vlasnika: danas i prosjek iz dnevnih tabela (F067), aktivne uživo samo za taj lokal. */
export async function loadHomeSummary(
  client: SupabaseClient<Database>, venueId: string, today: string,
): Promise<{ ok: true; data: HomeSummary } | { ok: false }> {
  try {
    const [stats, active] = await Promise.all([
      loadOwnerStats(client, venueId, today, "today", "week"),
      client.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", venueId).in("status", [...ACTIVE_STATUSES]),
    ]);
    if (active.error) reportFailure("stats: active orders count failed", active.error);
    if (!stats.ok || active.error) return { ok: false };
    return { ok: true, data: { today: stats.data.counts.today, active: active.count ?? 0, serveMinutes: stats.data.serveMinutes.today } };
  } catch (e) {
    reportFailure("stats: home summary threw", e);
    return { ok: false };
  }
}
