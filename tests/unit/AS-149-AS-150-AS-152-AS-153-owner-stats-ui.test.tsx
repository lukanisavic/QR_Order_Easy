// F069: čiste funkcije, učitavanje (grane greške) i server sekcija (stanja: greška, prazno, uspjeh).
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { avgServeSecondsOf } from "@/lib/stats/serve-time";
import {
  addDays, bestSellerRange, chartFrom, chartTick, chartSeries, countRanges, parseBestSellerPeriod, parseChartPeriod, topProducts,
} from "@/lib/stats/owner-stats";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  load: vi.fn(),
  venueRows: [] as unknown[], productRows: [] as unknown[], error: null as unknown, ids: [] as unknown[],
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (k: string, v?: Record<string, unknown>) => {
    const s = (sr.PanelStats as unknown as Record<string, string>)[k] ?? k;
    return v ? s.replace(/\{(\w+)(?:, number)?\}/g, (_, n) => String(v[n])) : s;
  },
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/stats/owner-load", () => ({ loadOwnerStats: (...a: unknown[]) => m.load(...a) }));
import { OwnerStatsSection } from "@/components/panel/owner-stats-section";

afterEach(() => { cleanup(); m.load.mockReset(); m.access = { kind: "allowed", role: "owner", venueId: "v1" }; });
const wrap = (ui: React.ReactNode) => <NextIntlClientProvider locale="sr" messages={sr}>{ui}</NextIntlClientProvider>;

describe("F069 čiste funkcije", () => {
  it("test_AS_149_count_ranges_start_week_on_monday_and_month_on_first", () => {
    expect(countRanges("2026-10-20")).toEqual({
      today: { from: "2026-10-20", to: "2026-10-20" }, week: { from: "2026-10-19", to: "2026-10-20" }, month: { from: "2026-10-01", to: "2026-10-20" },
    });
    expect(countRanges("2026-11-01").week.from).toBe("2026-10-26"); // sedmica počinje u prošlom mjesecu
  });
  it("test_AS_150_best_seller_ranges_and_parsing", () => {
    expect(bestSellerRange("today", "2026-10-20")).toEqual({ from: "2026-10-20", to: "2026-10-20" });
    expect(bestSellerRange("7d", "2026-10-20")).toEqual({ from: "2026-10-14", to: "2026-10-20" });
    expect(bestSellerRange("month", "2026-10-20")).toEqual({ from: "2026-10-01", to: "2026-10-20" });
    expect(bestSellerRange("prev_month", "2026-10-20")).toEqual({ from: "2026-09-01", to: "2026-09-30" });
    expect(bestSellerRange("prev_month", "2027-01-05")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(parseBestSellerPeriod("month")).toBe("month");
    expect(parseBestSellerPeriod("zlo")).toBe("7d");
    expect(parseBestSellerPeriod(undefined)).toBe("7d");
    expect(parseChartPeriod("month")).toBe("month");
    expect(parseChartPeriod("x")).toBe("week");
    expect(addDays("2026-02-27", 2)).toBe("2026-03-01");
  });
  it("test_AS_150_top_products_returns_at_most_10_sorted_by_quantity", () => {
    const rows = Array.from({ length: 14 }, (_, i) => ({ start: "2026-10-01", productName: `P${String(i).padStart(2, "0")}`, quantity: i + 1 }));
    rows.push({ start: "2026-09-01", productName: "P13", quantity: 10 }, { start: "2026-09-01", productName: "Nula", quantity: 0 });
    const top = topProducts(rows);
    expect(top).toHaveLength(10);
    expect(top[0]).toEqual({ productName: "P13", quantity: 24 });
    expect(top.map((t) => t.productName)).not.toContain("Nula");
    expect(top.map((t) => t.quantity)).toEqual([...top.map((t) => t.quantity)].sort((a, b) => b - a));
    expect(topProducts([{ start: "a", productName: "B", quantity: 2 }, { start: "a", productName: "A", quantity: 2 }]).map((t) => t.productName)).toEqual(["A", "B"]);
  });
  it("test_AS_152_rejected_do_not_enter_average_serve_time", () => {
    // Prosjek dijeli samo sa posluženim, ne sa svim porudžbinama; odbijene ne ulaze u zbir sekundi.
    const t = { start: "2026-10-12", orders: 3, served: 1, rejected: 2, serveSecondsSum: 300, avgServeSeconds: 300 };
    expect(avgServeSecondsOf([t])).toBe(300);
    expect(avgServeSecondsOf([{ ...t, orders: 2, served: 0, rejected: 2, serveSecondsSum: 0, avgServeSeconds: null }])).toBeNull();
  });
  it("test_AS_153_chart_series_has_12_buckets_without_gaps", () => {
    expect(chartFrom("2026-10-20", "week")).toBe("2026-08-03");
    expect(chartFrom("2026-02-10", "month")).toBe("2025-03-01");
    const w = chartSeries([{ start: "2026-10-05", orders: 4, served: 4, rejected: 0, serveSecondsSum: 0, avgServeSeconds: null }], "2026-10-20", "week");
    expect(w).toHaveLength(12);
    expect(w.at(-1)).toEqual({ start: "2026-10-19", orders: 0 });
    expect(w.find((x) => x.start === "2026-10-05")?.orders).toBe(4);
    const mo = chartSeries([], "2026-02-10", "month");
    expect(mo.map((x) => x.start).slice(0, 2)).toEqual(["2025-03-01", "2025-04-01"]);
    expect(mo.at(-1)?.start).toBe("2026-02-01");
    expect(chartSeries([], "2026-12-10", "month").at(-1)?.start).toBe("2026-12-01");
  });
});

describe("F069 loadOwnerStats (grane greške)", () => {
  function fake(venue: { data: unknown; error: unknown }, product: { data: unknown; error: unknown }) {
    // F176: čitanje ide kroz RPC (.range) umjesto direktnog čitanja tabele
    return { rpc: (fn: string) => ({ range: async () => (fn === "stats_venue_totals" ? venue : product) }) } as never;
  }
  it("test_AS_149_load_fails_when_any_query_fails_and_succeeds_with_empty_data", async () => {
    const { loadOwnerStats } = await vi.importActual<typeof import("@/lib/stats/owner-load")>("@/lib/stats/owner-load");
    const ok = { data: [], error: null };
    expect(await loadOwnerStats(fake({ data: null, error: { message: "x" } }, ok), "v", "2026-10-20", "7d", "week")).toEqual({ ok: false });
    expect(await loadOwnerStats(fake(ok, { data: null, error: { message: "mreža" } }), "v", "2026-10-20", "7d", "week")).toEqual({ ok: false });
    const r = await loadOwnerStats(fake(ok, ok), "v", "2026-10-20", "month", "month");
    expect(r).toMatchObject({ ok: true, data: { counts: { today: 0, week: 0, month: 0 }, best: [] } });
  });
});

describe("F069 sekcija", () => {
  const data = {
    counts: { today: 2, week: 5, month: 17 },
    serveMinutes: { today: 5.5, week: null, month: 7 },
    best: [{ productName: "Pivo", quantity: 9 }, { productName: "Kafa", quantity: 4 }],
    chart: [{ start: "2026-10-12", orders: 3 }, { start: "2026-10-19", orders: 6 }],
  };
  it("test_AS_149_AS_150_shows_counts_and_top_list_for_own_venue_only", async () => {
    m.load.mockResolvedValue({ ok: true, data });
    render(wrap(await OwnerStatsSection({ period: "month", chart: "month" })));
    expect(screen.getByTestId("stats-count-today").textContent).toContain("2");
    expect(screen.getByTestId("stats-count-week").textContent).toContain("5");
    expect(screen.getByTestId("stats-count-month").textContent).toContain("17");
    expect(screen.getByTestId("stats-best-list").textContent).toContain("1. Pivo");
    expect(screen.getAllByTestId("stats-bar")).toHaveLength(2);
    // Vrijednosti i datumi su vidljivi (ne samo aria-label)
    expect(screen.getAllByTestId("stats-bar-value").map((e) => e.textContent)).toEqual(["3", "6"]);
    expect(screen.getAllByTestId("stats-bar-date").map((e) => e.textContent)).toEqual(["10.26", "10.26"]); // mjesečni prikaz: MM.YY
    expect(chartTick("2026-10-19", "week")).toBe("19.10.");
    expect(chartTick("2026-02-01", "month")).toBe("02.26");
    expect(screen.getByTestId("stats-period-month").getAttribute("aria-current")).toBe("true");
    expect(screen.getByTestId("stats-chart-month").getAttribute("aria-current")).toBe("true");
    expect(screen.getByTestId("stats-period-7d").getAttribute("href")).toBe("/panel/statistika?period=7d&chart=month");
    expect(m.load.mock.calls[0][1]).toBe("v1"); // samo lokal iz sesije
    expect(m.load.mock.calls[0][3]).toBe("month");
  });
  it("test_AS_186_picker_renders_all_four_period_links_with_working_hrefs_and_one_selected", async () => {
    m.load.mockResolvedValue({ ok: true, data });
    render(wrap(await OwnerStatsSection({ period: "prev_month", chart: "week" })));
    const periods = ["today", "7d", "month", "prev_month"];
    for (const p of periods) {
      const a = screen.getByTestId(`stats-period-${p}`);
      expect(a.tagName).toBe("A");
      expect(a.getAttribute("href")).toBe(`/panel/statistika?period=${p}&chart=week`);
      expect(a.textContent?.trim().length).toBeGreaterThan(0);
    }
    expect(screen.getAllByTestId(/^stats-period-/)).toHaveLength(4);
    expect(periods.filter((p) => screen.getByTestId(`stats-period-${p}`).getAttribute("aria-current") === "true")).toEqual(["prev_month"]);
    expect(m.load.mock.calls[0][3]).toBe("prev_month");
  });
  it("test_AS_153_chart_switch_links_keep_selected_period", async () => {
    m.load.mockResolvedValue({ ok: true, data });
    render(wrap(await OwnerStatsSection({})));
    expect(screen.getByTestId("stats-chart-month").getAttribute("href")).toBe("/panel/statistika?period=7d&chart=month");
    expect(m.load.mock.calls[0][3]).toBe("7d");
    expect(m.load.mock.calls[0][4]).toBe("week");
  });
  it("test_AS_150_empty_state_has_message_and_button", async () => {
    m.load.mockResolvedValue({ ok: true, data: { counts: { today: 0, week: 0, month: 0 }, serveMinutes: { today: null, week: null, month: null }, best: [], chart: [{ start: "2026-10-19", orders: 0 }] } });
    render(wrap(await OwnerStatsSection({})));
    expect(screen.getByTestId("stats-best-empty")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Idi na porudžbine" }).getAttribute("href")).toBe("/panel/porudzbine");
    expect(screen.getByTestId("stats-chart-empty")).toBeTruthy();
    expect(screen.queryByTestId("stats-bar")).toBeNull();
  });
  it("test_AS_149_error_state_and_forbidden_access", async () => {
    m.load.mockResolvedValue({ ok: false });
    render(wrap(await OwnerStatsSection({})));
    expect(screen.getByTestId("stats-load-error").getAttribute("role")).toBe("alert");
    cleanup();
    m.access = { kind: "denied" };
    expect(await OwnerStatsSection({})).toBeNull();
    expect(m.load).toHaveBeenCalledTimes(1);
  });
});
