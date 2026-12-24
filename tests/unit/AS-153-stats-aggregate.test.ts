import { describe, expect, it } from "vitest";
import { periodStart } from "@/lib/stats/aggregate";
import { fetchProductStats, fetchVenueStats } from "@/lib/stats/fetch";

describe("F067 sedmični i mjesečni zbirovi", () => {
  it("test_AS_153_period_start_week_is_monday_month_is_first", () => {
    expect(periodStart("2026-10-05", "week")).toBe("2026-10-05");
    expect(periodStart("2026-10-11", "week")).toBe("2026-10-05"); // nedjelja
    expect(periodStart("2026-11-01", "week")).toBe("2026-10-26"); // sedmica preko granice mjeseca
    expect(periodStart("2026-12-31", "month")).toBe("2026-12-01");
    expect(() => periodStart("31.12.2026", "month")).toThrow();
  });
});

// F176: čitanje ide kroz RPC sa straničenjem (.range). Lažni klijent drži cijeli skup redova i vraća samo
// traženi isječak [from, to] (kao PostgREST), a traženi opsezi se bilježe pa test provjerava stvarne pomake.
function fakeClient(result: { data: unknown[] | null; error: unknown }) {
  const ranges: Array<[number, number]> = [];
  const client = {
    rpc: () => ({
      range: (from: number, to: number) => {
        ranges.push([from, to]);
        return Promise.resolve({ data: result.data ? result.data.slice(from, to + 1) : null, error: result.error });
      },
    }),
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return Object.assign(client as any, { ranges });
}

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
    const bad = fakeClient({ data: [{ period_start: "x" }], error: null });
    expect(await fetchVenueStats(bad, "v", "2026-10-01", "2026-10-10", "week")).toEqual({ ok: false, error: "forbidden_or_failed" });
    expect(await fetchProductStats(bad, "v", "2026-10-01", "2026-10-10", "week")).toEqual({ ok: false, error: "forbidden_or_failed" });
  });
  it("test_AS_153_valid_rows_are_aggregated", async () => {
    const c = fakeClient({ data: [{ period_start: "2026-10-01", orders_count: 1, served_count: 1, rejected_count: 0, serve_seconds_sum: 60 }], error: null });
    expect(await fetchVenueStats(c, "v", "2026-10-01", "2026-10-10", "month")).toMatchObject({ ok: true, data: [{ start: "2026-10-01", avgServeSeconds: 60 }] });
    const p = fakeClient({ data: [{ period_start: "2026-09-28", product_name: "A", quantity: 2 }], error: null });
    expect(await fetchProductStats(p, "v", "2026-10-01", "2026-10-10", "week")).toMatchObject({ ok: true, data: [{ productName: "A", quantity: 2 }] });
  });
  it("test_AS_150_pages_are_followed_until_a_short_page_so_nothing_is_cut_at_1000", async () => {
    const all = Array.from({ length: 2001 }, (_, k) => ({ period_start: "2026-10-01", product_name: `P${k}`, quantity: 1 }));
    const c = fakeClient({ data: all, error: null });
    const r = await fetchProductStats(c, "v", "2026-10-01", "2026-10-31", "month");
    expect(r.ok && r.data).toHaveLength(2001);
    expect(r.ok && r.data[2000].productName).toBe("P2000"); // zadnji red nije odsječen
    expect(c.ranges).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });
  it("test_AS_150_exact_multiple_of_page_size_asks_for_one_more_empty_page_and_venue_totals_page_too", async () => {
    const exact = Array.from({ length: 1000 }, (_, k) => ({ period_start: "2026-10-01", product_name: `P${k}`, quantity: 1 }));
    const c = fakeClient({ data: exact, error: null });
    const r = await fetchProductStats(c, "v", "2026-10-01", "2026-10-31", "month");
    expect(r.ok && r.data).toHaveLength(1000);
    expect(c.ranges).toEqual([[0, 999], [1000, 1999]]);
    const v = Array.from({ length: 1001 }, (_, k) => ({ period_start: `2026-${String((k % 12) + 1).padStart(2, "0")}-01`, orders_count: 1, served_count: 1, rejected_count: 0, serve_seconds_sum: 60 }));
    const vc = fakeClient({ data: v, error: null });
    const vr = await fetchVenueStats(vc, "v", "2026-01-01", "2026-12-31", "month");
    expect(vr.ok && vr.data).toHaveLength(1001);
    expect(vc.ranges).toEqual([[0, 999], [1000, 1999]]);
  });
});
