import { describe, expect, it } from "vitest";
import { filterVenuesByName, normalizeSearch, parseSearchParam, splitVenues, type VenueRow } from "@/lib/admin/venues";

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
