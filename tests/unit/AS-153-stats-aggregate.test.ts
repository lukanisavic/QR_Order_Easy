import { describe, expect, it } from "vitest";
import { aggregateProductStats, aggregateVenueStats, periodStart } from "@/lib/stats/aggregate";
import { fetchProductStats, fetchVenueStats } from "@/lib/stats/fetch";

const row = (day: string, o = 0, s = 0, r = 0, secs = 0) => ({ day, orders_count: o, served_count: s, rejected_count: r, serve_seconds_sum: secs });

describe("F067 sedmični i mjesečni zbirovi", () => {
  it("test_AS_153_period_start_week_is_monday_month_is_first", () => {
    expect(periodStart("2026-10-05", "week")).toBe("2026-10-05");
    expect(periodStart("2026-10-11", "week")).toBe("2026-10-05"); // nedjelja
    expect(periodStart("2026-11-01", "week")).toBe("2026-10-26"); // sedmica preko granice mjeseca
    expect(periodStart("2026-12-31", "month")).toBe("2026-12-01");
    expect(() => periodStart("31.12.2026", "month")).toThrow();
  });

  it("test_AS_153_aggregate_sums_daily_rows_newest_first_and_average_is_null_without_served", () => {
    const w = aggregateVenueStats([row("2026-10-05", 2, 1, 1, 100), row("2026-10-07", 1, 1, 0, 300), row("2026-10-14", 1, 0, 1, 0)], "week");
    expect(w.map((x) => [x.start, x.orders, x.served, x.rejected, x.avgServeSeconds])).toEqual([
      ["2026-10-12", 1, 0, 1, null], ["2026-10-05", 3, 2, 1, 200],
    ]);
    expect(aggregateVenueStats([], "month")).toEqual([]);
    expect(aggregateVenueStats([row("2026-10-05", 3, 3, 0, 9), row("2026-11-01", 1, 1, 0, 1)], "month").map((x) => x.start)).toEqual(["2026-11-01", "2026-10-01"]);
  });

  it("test_AS_153_aggregate_rejects_malformed_rows", () => {
    expect(() => aggregateVenueStats([row("2026-13-45", 1)], "week")).toThrow();
    expect(() => aggregateVenueStats([row("2026-10-05", -1)], "week")).toThrow();
    expect(() => aggregateProductStats([{ day: "2026-10-05", product_name: "", quantity: 1 }], "week")).toThrow();
  });

  it("test_AS_153_product_totals_sorted_by_quantity_within_period", () => {
    const p = aggregateProductStats([
      { day: "2026-10-05", product_name: "B", quantity: 1 }, { day: "2026-10-06", product_name: "A", quantity: 1 },
      { day: "2026-10-07", product_name: "B", quantity: 2 }, { day: "2026-11-02", product_name: "C", quantity: 5 },
    ], "month");
    expect(p.map((x) => [x.start, x.productName, x.quantity])).toEqual([
      ["2026-11-01", "C", 5], ["2026-10-01", "B", 3], ["2026-10-01", "A", 1],
    ]);
  });
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fakeClient = (result: { data: unknown; error: unknown }): any => ({
  from: () => { const q: Record<string, unknown> = {}; for (const m of ["select", "eq", "gte", "lte"]) q[m] = () => q; q.order = () => Promise.resolve(result); return q; },
});

describe("F067 čitanje: grane greške", () => {
  it("test_AS_153_invalid_range_is_refused_without_query", async () => {
    const c = fakeClient({ data: [], error: null });
    expect(await fetchVenueStats(c, "v", "2026-10-10", "2026-10-01", "week")).toEqual({ ok: false, error: "invalid_range" });
    expect(await fetchProductStats(c, "v", "bad", "2026-10-01", "week")).toEqual({ ok: false, error: "invalid_range" });
  });
  it("test_AS_153_database_error_or_malformed_rows_give_failed_result", async () => {
    const err = fakeClient({ data: null, error: { message: "net" } });
    expect(await fetchVenueStats(err, "v", "2026-10-01", "2026-10-10", "week")).toEqual({ ok: false, error: "forbidden_or_failed" });
    expect(await fetchProductStats(err, "v", "2026-10-01", "2026-10-10", "week")).toEqual({ ok: false, error: "forbidden_or_failed" });
    const bad = fakeClient({ data: [{ day: "x" }], error: null });
    expect(await fetchVenueStats(bad, "v", "2026-10-01", "2026-10-10", "week")).toEqual({ ok: false, error: "forbidden_or_failed" });
    expect(await fetchProductStats(bad, "v", "2026-10-01", "2026-10-10", "week")).toEqual({ ok: false, error: "forbidden_or_failed" });
  });
  it("test_AS_153_valid_rows_are_aggregated", async () => {
    const c = fakeClient({ data: [row("2026-10-05", 1, 1, 0, 60)], error: null });
    expect(await fetchVenueStats(c, "v", "2026-10-01", "2026-10-10", "month")).toMatchObject({ ok: true, data: [{ start: "2026-10-01", avgServeSeconds: 60 }] });
    const p = fakeClient({ data: [{ day: "2026-10-05", product_name: "A", quantity: 2 }], error: null });
    expect(await fetchProductStats(p, "v", "2026-10-01", "2026-10-10", "week")).toMatchObject({ ok: true, data: [{ productName: "A", quantity: 2 }] });
  });
});
