import { describe, expect, it } from "vitest";
import { expiringVenues } from "@/lib/admin/trial-expiring";

// 2026-12-13 23:30 UTC = 2026-12-14 00:30 u Podgorici (zimsko vrijeme, UTC+1)
const now = new Date("2026-12-13T23:30:00Z");
const v = (id: string, status: string, paid: string | null) =>
  ({ id, name: id, status, trial_ends_at: null, paid_until: paid }) as never;

describe("lista 'ističe za 7 dana': plaćeno do", () => {
  it("test_AS_188_paid_venue_expiring_within_7_days_podgorica_is_listed", () => {
    const r = expiringVenues([v("a", "active", "2026-12-14"), v("b", "active", "2026-12-21")], now);
    expect(r.map((x) => [x.id, x.kind, x.expiresOn])).toEqual([["a", "paid", "2026-12-14"], ["b", "paid", "2026-12-21"]]);
  });
  it("test_AS_188_failure_paid_venue_beyond_7_days_or_already_expired_is_not_listed", () => {
    const r = expiringVenues([v("far", "active", "2026-12-22"), v("past", "active", "2026-12-13"), v("none", "active", null)], now);
    expect(r).toEqual([]);
  });
  it("test_AS_188_disabled_venue_with_paid_until_is_not_listed_and_nothing_is_deactivated", () => {
    const venues = [v("off", "disabled", "2026-12-15"), v("on", "active", "2026-12-15")];
    const copy = JSON.stringify(venues);
    expect(expiringVenues(venues, now).map((x) => x.id)).toEqual(["on"]);
    expect(JSON.stringify(venues)).toBe(copy);
  });
});
