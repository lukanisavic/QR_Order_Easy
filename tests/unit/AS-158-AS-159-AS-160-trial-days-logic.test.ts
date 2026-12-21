// F066: čista logika preostalih dana probe (dan = kalendarski dan u Europe/Podgorica).
import { describe, expect, it } from "vitest";
import { resolveVenueAccess } from "@/lib/auth/venue-access";
import { trialState } from "@/lib/panel/trial-days";

const at = (iso: string) => new Date(iso);

describe("trialState", () => {
  it("test_AS_158_counts_remaining_calendar_days", () => {
    expect(trialState("trial", "2026-12-24T10:00:00Z", at("2026-12-20T08:00:00Z"))).toEqual({ kind: "running", daysLeft: 4, warn: true });
    expect(trialState("trial", "2027-01-20T10:00:00Z", at("2026-12-20T08:00:00Z"))).toMatchObject({ daysLeft: 31, warn: false });
  });
  it("test_AS_158_midnight_local_boundary_uses_belgrade_day", () => {
    // 23:30 UTC 20.12. = 00:30 lokalno 21.12.; istek 22.12. 10:00 => 1 dan
    expect(trialState("trial", "2026-12-22T10:00:00Z", at("2026-12-20T23:30:00Z"))).toMatchObject({ daysLeft: 1 });
    // 22:59 UTC 20.12. = 23:59 lokalno 20.12. => 2 dana
    expect(trialState("trial", "2026-12-22T10:00:00Z", at("2026-12-20T22:59:00Z"))).toMatchObject({ daysLeft: 2 });
    // istek 23:30 UTC = 00:30 sljedećeg lokalnog dana
    expect(trialState("trial", "2026-12-20T23:30:00Z", at("2026-12-20T12:00:00Z"))).toMatchObject({ daysLeft: 1 });
  });
  it("test_AS_158_dst_change_does_not_shift_count", () => {
    // pomak na ljetno vrijeme 29.3.2026: 28.3. -> 3.4. = 6 dana
    expect(trialState("trial", "2026-04-03T10:00:00Z", at("2026-03-28T10:00:00Z"))).toMatchObject({ daysLeft: 6 });
    // pomak na zimsko vrijeme 25.10.2026
    expect(trialState("trial", "2026-10-30T10:00:00Z", at("2026-10-24T10:00:00Z"))).toMatchObject({ daysLeft: 6 });
  });
  it("test_AS_159_warning_starts_exactly_7_days_before", () => {
    expect(trialState("trial", "2026-12-28T10:00:00Z", at("2026-12-21T10:00:00Z"))).toEqual({ kind: "running", daysLeft: 7, warn: true });
    expect(trialState("trial", "2026-12-29T10:00:00Z", at("2026-12-21T10:00:00Z"))).toEqual({ kind: "running", daysLeft: 8, warn: false });
    expect(trialState("trial", "2026-12-21T18:00:00Z", at("2026-12-21T10:00:00Z"))).toEqual({ kind: "running", daysLeft: 0, warn: true });
  });
  it("test_AS_160_expired_trial_is_reported_but_access_stays_allowed", () => {
    expect(trialState("trial", "2026-12-10T10:00:00Z", at("2026-12-21T10:00:00Z"))).toEqual({ kind: "expired", daysAgo: 11 });
    expect(resolveVenueAccess({ role: "owner", venue_id: "v1" }, "trial")).toMatchObject({ kind: "allowed" });
  });
  it("test_AS_158_no_state_for_other_statuses_or_bad_dates", () => {
    expect(trialState("active", "2026-12-24T10:00:00Z")).toEqual({ kind: "none" });
    expect(trialState("disabled", "2026-12-24T10:00:00Z")).toEqual({ kind: "none" });
    expect(trialState("trial", null)).toEqual({ kind: "none" });
    expect(trialState("trial", "nije-datum")).toEqual({ kind: "none" });
    expect(trialState(null, undefined)).toEqual({ kind: "none" });
  });
});
