import { periodStart, type ProductTotals, type StatsPeriod, type VenueTotals } from "./aggregate";

// F069: čiste funkcije za ekran statistike vlasnika. Sve računa iz dnevnih redova (F067), nikad iz porudžbina.

export type BestSellerPeriod = "today" | "7d" | "month" | "prev_month";
export const BEST_SELLER_PERIODS: readonly BestSellerPeriod[] = ["today", "7d", "month", "prev_month"];
export type ChartPeriod = "week" | "month";
export const TOP_PRODUCTS_LIMIT = 10;
export const CHART_BUCKETS = 12;

const DAY_MS = 86_400_000;
const ymd = (t: number) => new Date(t).toISOString().slice(0, 10);
const ms = (day: string) => Date.parse(`${day}T00:00:00Z`);

export function addDays(day: string, n: number): string {
  return ymd(ms(day) + n * DAY_MS);
}

export function parseBestSellerPeriod(v: string | undefined): BestSellerPeriod {
  return BEST_SELLER_PERIODS.find((p) => p === v) ?? "7d";
}
export function parseChartPeriod(v: string | undefined): ChartPeriod {
  return v === "month" ? "month" : "week";
}

/** Opseg dana (uključivo) za izabrani period najprodavanijih; `today` je dan u Europe/Podgorica. */
export function bestSellerRange(period: BestSellerPeriod, today: string): { from: string; to: string } {
  switch (period) {
    case "today": return { from: today, to: today };
    case "7d": return { from: addDays(today, -6), to: today };
    case "month": return { from: periodStart(today, "month"), to: today };
    case "prev_month": {
      const thisMonth = periodStart(today, "month");
      const last = addDays(thisMonth, -1);
      return { from: periodStart(last, "month"), to: last };
    }
  }
}

export type CountSummary = { today: number; week: number; month: number };
export function sumOrders(totals: readonly VenueTotals[]): number {
  return totals.reduce((s, t) => s + t.orders, 0);
}

/** Opsezi za brojeve: danas, tekuća sedmica (od ponedjeljka) i tekući mjesec. */
export function countRanges(today: string) {
  return {
    today: { from: today, to: today },
    week: { from: periodStart(today, "week"), to: today },
    month: { from: periodStart(today, "month"), to: today },
  };
}

/**
 * Poznato ograničenje (F177): dnevna tabela proizvoda čuva samo naziv u trenutku porudžbine (name_snapshot), bez ID-a
 * proizvoda, a stare porudžbine se brišu nakon 7 dana, pa se ID ne može dopuniti unazad. Zato se Top 10 grupiše po
 * nazivu: preimenovan proizvod se prikazuje kao dva reda, a dva različita proizvoda istog naziva se spajaju.
 * Rješenje traži novu kolonu product_id u daily_product_stats (veća promjena šeme), pa je ovdje samo dokumentovano.
 */
/** Spaja količine po nazivu preko svih razdoblja i vraća najviše 10 najprodavanijih (po količini, pa po nazivu). */
export function topProducts(totals: readonly ProductTotals[], limit: number = TOP_PRODUCTS_LIMIT): Array<{ productName: string; quantity: number }> {
  const map = new Map<string, number>();
  for (const t of totals) if (t.quantity > 0) map.set(t.productName, (map.get(t.productName) ?? 0) + t.quantity);
  return [...map.entries()]
    .map(([productName, quantity]) => ({ productName, quantity }))
    .sort((a, b) => b.quantity - a.quantity || a.productName.localeCompare(b.productName))
    .slice(0, limit);
}

/** Početak opsega za grafik: posljednjih CHART_BUCKETS sedmica ili mjeseci (uključujući tekuću). */
export function chartFrom(today: string, period: StatsPeriod): string {
  if (period === "week") return addDays(periodStart(today, "week"), -7 * (CHART_BUCKETS - 1));
  const [y, m] = today.split("-").map(Number);
  const idx = y * 12 + (m - 1) - (CHART_BUCKETS - 1);
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}-01`;
}

/** Redovi grafika od najstarijeg ka najnovijem; razdoblja bez porudžbina su 0 (nema rupa). */
export function chartSeries(totals: readonly VenueTotals[], today: string, period: StatsPeriod): Array<{ start: string; orders: number }> {
  const byStart = new Map(totals.map((t) => [t.start, t.orders]));
  const out: Array<{ start: string; orders: number }> = [];
  let cur = chartFrom(today, period);
  for (let i = 0; i < CHART_BUCKETS; i++) {
    out.push({ start: cur, orders: byStart.get(cur) ?? 0 });
    if (period === "week") cur = addDays(cur, 7);
    else {
      const [y, m] = cur.split("-").map(Number);
      const idx = y * 12 + m;
      cur = `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}-01`;
    }
  }
  return out;
}

/** Kratka oznaka ose: sedmica "DD.MM." (ponedjeljak), mjesec "MM.YY". */
export function chartTick(start: string, period: "week" | "month"): string {
  const [y, m, d] = start.split("-");
  return period === "month" ? `${m}.${y.slice(2)}` : `${d}.${m}.`;
}
