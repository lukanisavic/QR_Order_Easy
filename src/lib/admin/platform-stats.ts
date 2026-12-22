import { z } from "zod";

export const VENUE_STATUSES = ["pending", "trial", "active", "disabled", "rejected"] as const;
export type VenueStatusKey = (typeof VENUE_STATUSES)[number];

/**
 * Odluka (F177, M7): "ukupan broj porudžbina" na platformi NE uključuje odbijene porudžbine, isto kao broj porudžbina
 * vlasnika (AS-149/AS-154). Pravilo živi u bazi: daily_venue_stats.orders_count se ne povećava za odbijene.
 */
export const ORDERS_TOTAL_EXCLUDES_REJECTED = true;

const countSchema = z.coerce.number().int().min(0);
const rpcSchema = z.object({
  venues_by_status: z.record(z.string(), countSchema),
  orders_total: countSchema,
});

export type PlatformStats = { venuesByStatus: Record<VenueStatusKey, number>; venuesTotal: number; ordersTotal: number };

/** Pretvara odgovor RPC-a u tipizovan oblik; nedostajući statusi su 0, nepoznati se ignorišu. Neispravan oblik -> null. */
export function parsePlatformStats(raw: unknown): PlatformStats | null {
  const r = rpcSchema.safeParse(raw);
  if (!r.success) return null;
  const venuesByStatus = Object.fromEntries(VENUE_STATUSES.map((s) => [s, r.data.venues_by_status[s] ?? 0])) as Record<VenueStatusKey, number>;
  const venuesTotal = VENUE_STATUSES.reduce((a, s) => a + venuesByStatus[s], 0);
  return { venuesByStatus, venuesTotal, ordersTotal: r.data.orders_total };
}
