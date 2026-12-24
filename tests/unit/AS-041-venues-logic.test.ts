import { describe, expect, it } from "vitest";
import { fetchAllVenues, filterVenuesByName, normalizeSearch, paginate, parsePageParam, parseSearchParam, splitVenues, type VenueRow } from "@/lib/admin/venues";
import { endOfPodgoricaDay, expiringDbFilter } from "@/lib/admin/trial-expiring";

type V = Pick<VenueRow, "name" | "status" | "created_at">;
const v = (name: string, status: string, created = "2026-12-01T10:00:00Z"): V => ({
  name,
  status: status as V["status"],
  created_at: created,
});

describe("venues pure logic", () => {
  it("test_AS_056_search_is_case_and_diacritic_insensitive", () => {
    const list = [{ name: "Kafić Đuro" }, { name: "Pizzeria Roma" }, { name: "Šank" }];
    expect(filterVenuesByName(list, "kafic")).toHaveLength(1);
    expect(filterVenuesByName(list, "ĐURO")).toHaveLength(1);
    expect(filterVenuesByName(list, "djuro")).toHaveLength(1);
    expect(filterVenuesByName(list, "sank")).toHaveLength(1);
    expect(filterVenuesByName(list, "xyz")).toHaveLength(0);
  });
  it("test_AS_056_empty_query_returns_all", () => {
    const list = [{ name: "A" }, { name: "B" }];
    expect(filterVenuesByName(list, "")).toHaveLength(2);
    expect(filterVenuesByName(list, "   ")).toHaveLength(2);
    expect(filterVenuesByName(list, undefined)).toHaveLength(2);
    expect(normalizeSearch("  ABC ")).toBe("abc");
  });
  it("test_AS_042_pending_split_from_others", () => {
    const { pending, others } = splitVenues([v("B", "active"), v("P2", "pending", "2026-12-02T00:00:00Z"), v("A", "trial"), v("P1", "pending")]);
    expect(pending.map((x) => x.name)).toEqual(["P1", "P2"]);
    expect(others.map((x) => x.name)).toEqual(["A", "B"]);
  });
  it("test_AS_056_parseSearchParam_handles_array_undefined_and_long", () => {
    expect(parseSearchParam(undefined)).toBe("");
    expect(parseSearchParam(["a", "b"])).toBe("a");
    expect(parseSearchParam("x".repeat(500))).toHaveLength(100);
  });
});

describe("server-side search and listing (F132)", () => {
  it("test_AS_056_d_finds_djurdja_and_dj_finds_stroked_d_and_whitespace_collapses", () => {
    const list = [{ name: "Đurđa" }, { name: "Caffe  Bar" }, { name: "Roma" }];
    expect(filterVenuesByName(list, "durda")).toHaveLength(1);
    expect(filterVenuesByName(list, "djurdja")).toHaveLength(1);
    expect(filterVenuesByName(list, "đurđa")).toHaveLength(1);
    expect(filterVenuesByName(list, "d")).toHaveLength(1);
  });
  it("test_AS_056_internal_double_spaces_do_not_break_matching", () => {
    const list = [{ name: "Caffe   Bar Demo" }, { name: "Roma" }];
    expect(filterVenuesByName(list, "caffe bar")).toHaveLength(1);
    expect(filterVenuesByName(list, "caffe    bar")).toHaveLength(1);
    expect(filterVenuesByName([{ name: "Caffe Bar" }], "caffe   bar")).toHaveLength(1);
  });
  it("test_AS_041_fetchAllVenues_reads_past_the_1000_row_cap", async () => {
    const mkRows = (n: number, off: number) => Array.from({ length: n }, (_, i) => ({ id: `v${off + i}` }));
    const total = 2300;
    const calls: number[] = [];
    const supabase = {
      from: () => ({
        select: () => {
          const q: Record<string, unknown> = {};
          q.order = () => q;
          q.range = async (a: number, b: number) => {
            calls.push(a);
            return { data: mkRows(Math.max(0, Math.min(b + 1, total) - a), a), error: null };
          };
          return q;
        },
      }),
    };
    const { data, error } = await fetchAllVenues(supabase);
    expect(error).toBeNull();
    expect(data).toHaveLength(2300);
    expect(calls).toEqual([0, 1000, 2000]);
  });
  it("test_AS_041_fetchAllVenues_returns_error", async () => {
    const supabase = { from: () => ({ select: () => ({ order() { return this; }, range: async () => ({ data: null, error: { m: 1 } }) }) }) };
    expect((await fetchAllVenues(supabase)).error).toEqual({ m: 1 });
  });
  it("test_AS_041_paginate_clamps_pages", () => {
    const items = Array.from({ length: 50 }, (_, i) => i);
    expect(paginate(items, 1).items).toHaveLength(24);
    expect(paginate(items, 3).items).toHaveLength(2);
    expect(paginate(items, 99).page).toBe(3);
    expect(paginate(items, -4).page).toBe(1);
    expect(paginate([], 1)).toEqual({ items: [], page: 1, pages: 1 });
    expect(parsePageParam("2")).toBe(2);
    expect(parsePageParam("x")).toBe(1);
    expect(parsePageParam(["3", "4"])).toBe(3);
  });
  it("test_AS_053_db_filter_bounds_window_to_end_of_day_plus_7_in_podgorica", () => {
    // 2026-12-13 23:30Z = 14.12. u Podgorici -> prozor do 21.12. (kraj dana 22:59:59.999Z)
    const f = expiringDbFilter(new Date("2026-12-13T23:30:00Z"));
    expect(f).toContain("trial_ends_at.lte.2026-12-21T22:59:59.999Z");
    expect(f).toContain("paid_until.lte.2026-12-21");
    expect(endOfPodgoricaDay("2027-07-01").toISOString()).toBe("2027-07-01T21:59:59.999Z");
  });
});
