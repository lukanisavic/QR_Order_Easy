import { describe, expect, it } from "vitest";
import { expiringVenues } from "@/lib/admin/trial-expiring";

const now = new Date("2026-12-13T10:00:00Z");
const v = (id: string, status: string, trial: string | null, paid: string | null = null) =>
  ({ id, name: id, status, trial_ends_at: trial, paid_until: paid }) as never;

describe("expiringVenues", () => {
  it("test_AS_053_includes_trials_ending_within_7_days_sorted_by_date", () => {
    const r = expiringVenues(
      [v("c", "trial", "2026-12-19T12:00:00Z"), v("a", "trial", "2026-12-14T12:00:00Z"), v("b", "trial", "2026-12-20T09:00:00Z")],
      now,
    );
    expect(r.map((x) => x.id)).toEqual(["a", "c", "b"]);
  });
  it("test_AS_053_excludes_later_past_and_non_trial_venues", () => {
    const r = expiringVenues(
      [
        v("late", "trial", "2026-12-21T12:00:00Z"),
        v("past", "trial", "2026-12-12T12:00:00Z"),
        v("none", "trial", null),
        v("pend", "pending", "2026-12-15T12:00:00Z"),
        v("off", "disabled", "2026-12-15T12:00:00Z"),
      ],
      now,
    );
    expect(r).toEqual([]);
  });
  it("test_AS_053_includes_paid_until_within_7_days", () => {
    const r = expiringVenues([v("p", "active", null, "2026-12-15"), v("q", "active", null, "2027-01-15")], now);
    expect(r).toEqual([{ id: "p", name: "p", kind: "paid", expiresOn: "2026-12-15" }]);
  });
});
