import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { ymdSchema, type ProductTotals, type StatsPeriod, type VenueTotals } from "./aggregate";

type Client = SupabaseClient<Database>;
export type StatsResult<T> = { ok: true; data: T } | { ok: false; error: "invalid_range" | "forbidden_or_failed"; code?: string };

/** Kod greške baze ide uz neuspjeh (za prijavu u Sentry); bez koda ga nema. */
function failed(error: { code?: string } | null): { ok: false; error: "forbidden_or_failed"; code?: string } {
  return { ok: false, error: "forbidden_or_failed", ...(error?.code ? { code: error.code } : {}) };
}

function range(from: string, to: string): boolean {
  return ymdSchema.safeParse(from).success && ymdSchema.safeParse(to).success && from <= to;
}

const PAGE = 1000;

/**
 * Zbirove po sedmici/mjesecu računa baza (RPC, SECURITY INVOKER = iste RLS politike: samo vlasnik tog lokala i superadmin),
 * pa PostgREST ograničenje od 1000 redova ne odsijeca dane. Radi i za dane starije od 7 dana.
 */
export async function fetchVenueStats(
  client: Client, venueId: string, from: string, to: string, period: StatsPeriod,
): Promise<StatsResult<VenueTotals[]>> {
  if (!range(from, to)) return { ok: false, error: "invalid_range" };
  const rows: VenueTotals[] = [];
  for (let off = 0; ; off += PAGE) {
    const { data, error } = await client
      .rpc("stats_venue_totals", { p_venue_id: venueId, p_from: from, p_to: to, p_period: period })
      .range(off, off + PAGE - 1);
    if (error || !data) return failed(error);
    for (const r of data) {
      const ok = ymdSchema.safeParse(r.period_start).success
        && [r.orders_count, r.served_count, r.rejected_count, r.serve_seconds_sum].every((n) => Number.isFinite(Number(n)) && Number(n) >= 0);
      if (!ok) return { ok: false, error: "forbidden_or_failed" };
      const served = Number(r.served_count);
      rows.push({
        start: r.period_start, orders: Number(r.orders_count), served, rejected: Number(r.rejected_count),
        serveSecondsSum: Number(r.serve_seconds_sum),
        avgServeSeconds: served > 0 ? Math.round(Number(r.serve_seconds_sum) / served) : null,
      });
    }
    if (data.length < PAGE) break;
  }
  return { ok: true, data: rows };
}

export async function fetchProductStats(
  client: Client, venueId: string, from: string, to: string, period: StatsPeriod,
): Promise<StatsResult<ProductTotals[]>> {
  if (!range(from, to)) return { ok: false, error: "invalid_range" };
  const rows: ProductTotals[] = [];
  for (let off = 0; ; off += PAGE) {
    const { data, error } = await client
      .rpc("stats_product_totals", { p_venue_id: venueId, p_from: from, p_to: to, p_period: period })
      .range(off, off + PAGE - 1);
    if (error || !data) return failed(error);
    for (const r of data) {
      const q = Number(r.quantity);
      if (!ymdSchema.safeParse(r.period_start).success || !r.product_name || !Number.isFinite(q) || q < 0) {
        return { ok: false, error: "forbidden_or_failed" };
      }
      rows.push({ start: r.period_start, productName: r.product_name, quantity: q });
    }
    if (data.length < PAGE) break;
  }
  return { ok: true, data: rows };
}
