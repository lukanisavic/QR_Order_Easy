import { z } from "zod";

// F067/F176: sedmični i mjesečni zbirovi se računaju u bazi (RPC stats_*_totals) iz dnevnih redova; ovdje su samo tipovi i pomoćne funkcije.
// Dani su kalendarski datumi "YYYY-MM-DD" u Europe/Podgorica; sedmica počinje u ponedjeljak.

export const ymdSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), "Neispravan datum");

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
