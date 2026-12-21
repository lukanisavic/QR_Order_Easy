import { z } from "zod";

// F067: sedmični i mjesečni zbirovi se računaju iz dnevnih redova (daily_venue_stats / daily_product_stats).
// Dani su kalendarski datumi "YYYY-MM-DD" u Europe/Podgorica; sedmica počinje u ponedjeljak.

export const ymdSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), "Neispravan datum");

export const dailyVenueRowSchema = z.object({
  day: ymdSchema,
  orders_count: z.number().int().nonnegative(),
  served_count: z.number().int().nonnegative(),
  rejected_count: z.number().int().nonnegative(),
  serve_seconds_sum: z.number().nonnegative(),
});
export const dailyProductRowSchema = z.object({
  day: ymdSchema,
  product_name: z.string().min(1),
  quantity: z.number().int().nonnegative(),
});
export type DailyVenueRow = z.infer<typeof dailyVenueRowSchema>;
export type DailyProductRow = z.infer<typeof dailyProductRowSchema>;

export type StatsPeriod = "week" | "month";

export type VenueTotals = {
  /** Početak razdoblja (ponedjeljak sedmice ili prvi dan mjeseca). */
  start: string;
  orders: number;
  served: number;
  rejected: number;
  serveSecondsSum: number;
  /** Prosječno vrijeme posluženja u sekundama; null kad nema posluženih. */
  avgServeSeconds: number | null;
};
export type ProductTotals = { start: string; productName: string; quantity: number };

const DAY_MS = 86_400_000;

/** Početak razdoblja koje sadrži dan. */
export function periodStart(day: string, period: StatsPeriod): string {
  ymdSchema.parse(day);
  if (period === "month") return `${day.slice(0, 7)}-01`;
  const t = Date.parse(`${day}T00:00:00Z`);
  const dow = (new Date(t).getUTCDay() + 6) % 7; // ponedjeljak = 0
  return new Date(t - dow * DAY_MS).toISOString().slice(0, 10);
}

/** Zbir dnevnih redova po sedmici/mjesecu, najnovije razdoblje prvo. Neispravni redovi se odbacuju greškom. */
export function aggregateVenueStats(rows: readonly DailyVenueRow[], period: StatsPeriod): VenueTotals[] {
  const map = new Map<string, VenueTotals>();
  for (const raw of rows) {
    const r = dailyVenueRowSchema.parse(raw);
    const start = periodStart(r.day, period);
    const t = map.get(start) ?? { start, orders: 0, served: 0, rejected: 0, serveSecondsSum: 0, avgServeSeconds: null };
    t.orders += r.orders_count;
    t.served += r.served_count;
    t.rejected += r.rejected_count;
    t.serveSecondsSum += r.serve_seconds_sum;
    map.set(start, t);
  }
  return [...map.values()]
    .map((t) => ({ ...t, avgServeSeconds: t.served > 0 ? Math.round(t.serveSecondsSum / t.served) : null }))
    .sort((a, b) => (a.start < b.start ? 1 : -1));
}

/** Količine po proizvodu za svako razdoblje; unutar razdoblja najprodavaniji prvo (pa po nazivu). */
export function aggregateProductStats(rows: readonly DailyProductRow[], period: StatsPeriod): ProductTotals[] {
  const map = new Map<string, ProductTotals>();
  for (const raw of rows) {
    const r = dailyProductRowSchema.parse(raw);
    const start = periodStart(r.day, period);
    const key = `${start}|${r.product_name}`;
    const t = map.get(key) ?? { start, productName: r.product_name, quantity: 0 };
    t.quantity += r.quantity;
    map.set(key, t);
  }
  return [...map.values()].sort((a, b) =>
    a.start !== b.start ? (a.start < b.start ? 1 : -1) : b.quantity - a.quantity || a.productName.localeCompare(b.productName));
}
