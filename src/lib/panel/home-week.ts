import type { SupabaseClient } from "@supabase/supabase-js";
import { reportFailure } from "@/lib/report-failure";
import { periodStart } from "@/lib/stats/aggregate";
import { fetchProductStats } from "@/lib/stats/fetch";
import { addDays, topProducts } from "@/lib/stats/owner-stats";
import type { Database } from "@/lib/supabase/database.types";

export type HomeWeek = {
  /** Sedam dana od ponedjeljka; dani poslije današnjeg imaju `orders: null`. */
  days: Array<{ day: string; orders: number | null }>;
  best: Array<{ productName: string; quantity: number }>;
};

export const HOME_BEST_LIMIT = 5;

/**
 * F219: grafik sedmice i najprodavanije danas za početnu vlasnika, iz istih dnevnih tabela kao statistika (RLS: samo
 * vlastiti lokal). Dnevni redovi se čitaju direktno jer RPC zbirovi postoje samo po sedmici i mjesecu.
 */
export async function loadHomeWeek(client: SupabaseClient<Database>, venueId: string, today: string): Promise<{ ok: true; data: HomeWeek } | { ok: false }> {
  try {
    const monday = periodStart(today, "week");
    const [daily, products] = await Promise.all([
      client.from("daily_venue_stats").select("day, orders_count").eq("venue_id", venueId).gte("day", monday).lte("day", today),
      fetchProductStats(client, venueId, today, today, "month"),
    ]);
    if (daily.error || !daily.data || !products.ok) {
      reportFailure("stats: home week failed", daily.error ?? products);
      return { ok: false };
    }
    const byDay = new Map(daily.data.map((r) => [r.day, Number(r.orders_count)]));
    return {
      ok: true,
      data: {
        days: Array.from({ length: 7 }, (_, i) => {
          const day = addDays(monday, i);
          return { day, orders: day > today ? null : (byDay.get(day) ?? 0) };
        }),
        best: topProducts(products.data, HOME_BEST_LIMIT),
      },
    };
  } catch (e) {
    reportFailure("stats: home week threw", e);
    return { ok: false };
  }
}
