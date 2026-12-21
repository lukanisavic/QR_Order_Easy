import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import {
  aggregateProductStats, aggregateVenueStats, dailyProductRowSchema, dailyVenueRowSchema, ymdSchema,
  type ProductTotals, type StatsPeriod, type VenueTotals,
} from "./aggregate";

type Client = SupabaseClient<Database>;
export type StatsResult<T> = { ok: true; data: T } | { ok: false; error: "invalid_range" | "forbidden_or_failed" };

function range(from: string, to: string): boolean {
  return ymdSchema.safeParse(from).success && ymdSchema.safeParse(to).success && from <= to;
}

/** Čita dnevne redove (RLS: samo vlasnik tog lokala i superadmin) i zbraja ih po sedmici/mjesecu. Radi i za dane starije od 7 dana. */
export async function fetchVenueStats(
  client: Client, venueId: string, from: string, to: string, period: StatsPeriod,
): Promise<StatsResult<VenueTotals[]>> {
  if (!range(from, to)) return { ok: false, error: "invalid_range" };
  const { data, error } = await client.from("daily_venue_stats")
    .select("day, orders_count, served_count, rejected_count, serve_seconds_sum")
    .eq("venue_id", venueId).gte("day", from).lte("day", to).order("day");
  if (error || !data) return { ok: false, error: "forbidden_or_failed" };
  const parsed = data.map((r) => dailyVenueRowSchema.safeParse(r));
  if (parsed.some((p) => !p.success)) return { ok: false, error: "forbidden_or_failed" };
  return { ok: true, data: aggregateVenueStats(parsed.map((p) => p.data!), period) };
}

export async function fetchProductStats(
  client: Client, venueId: string, from: string, to: string, period: StatsPeriod,
): Promise<StatsResult<ProductTotals[]>> {
  if (!range(from, to)) return { ok: false, error: "invalid_range" };
  const { data, error } = await client.from("daily_product_stats")
    .select("day, product_name, quantity")
    .eq("venue_id", venueId).gte("day", from).lte("day", to).order("day");
  if (error || !data) return { ok: false, error: "forbidden_or_failed" };
  const parsed = data.map((r) => dailyProductRowSchema.safeParse(r));
  if (parsed.some((p) => !p.success)) return { ok: false, error: "forbidden_or_failed" };
  return { ok: true, data: aggregateProductStats(parsed.map((p) => p.data!), period) };
}
