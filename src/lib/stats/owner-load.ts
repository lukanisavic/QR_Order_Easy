import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { reportFailure } from "@/lib/report-failure";
import { avgServeSecondsOf, toServeMinutes } from "./serve-time";
import { fetchProductStats, fetchVenueStats } from "./fetch";
import {
  bestSellerRange, chartFrom, chartSeries, countRanges, sumOrders, topProducts,
  type BestSellerPeriod, type ChartPeriod,
} from "./owner-stats";

export type OwnerStats = {
  counts: { today: number; week: number; month: number };
  /** Prosječno vrijeme posluženja u minutama (null = nema posluženih). */
  serveMinutes: { today: number | null; week: number | null; month: number | null };
  best: Array<{ productName: string; quantity: number }>;
  chart: Array<{ start: string; orders: number }>;
};

/** Učitava statistiku samo za jedan lokal iz dnevnih tabela (F067); greška bilo kojeg upita = cijela greška. */
export async function loadOwnerStats(
  client: SupabaseClient<Database>, venueId: string, today: string, bestPeriod: BestSellerPeriod, chartPeriod: ChartPeriod,
): Promise<{ ok: true; data: OwnerStats } | { ok: false }> {
  const r = countRanges(today);
  const b = bestSellerRange(bestPeriod, today);
  const [d, w, m, p, c] = await Promise.all([
    fetchVenueStats(client, venueId, r.today.from, r.today.to, "month"),
    fetchVenueStats(client, venueId, r.week.from, r.week.to, "month"),
    fetchVenueStats(client, venueId, r.month.from, r.month.to, "month"),
    fetchProductStats(client, venueId, b.from, b.to, "month"),
    fetchVenueStats(client, venueId, chartFrom(today, chartPeriod), today, chartPeriod),
  ]);
  if (!d.ok || !w.ok || !m.ok || !p.ok || !c.ok) {
    // jedna prijava po učitavanju, ne po upitu
    reportFailure("stats: load failed", [d, w, m, p, c].find((x) => !x.ok));
    return { ok: false };
  }
  return {
    ok: true,
    data: {
      counts: { today: sumOrders(d.data), week: sumOrders(w.data), month: sumOrders(m.data) },
      serveMinutes: {
        today: toServeMinutes(avgServeSecondsOf(d.data)),
        week: toServeMinutes(avgServeSecondsOf(w.data)),
        month: toServeMinutes(avgServeSecondsOf(m.data)),
      },
      best: topProducts(p.data),
      chart: chartSeries(c.data, today, chartPeriod),
    },
  };
}
