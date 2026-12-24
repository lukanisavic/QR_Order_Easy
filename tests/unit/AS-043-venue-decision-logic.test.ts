import { describe, expect, it, vi } from "vitest";
import { decideVenue, decisionPatch, trialEndsFrom, type DecisionDeps } from "@/lib/admin/venue-decision";

const ID = "6f1c1b0e-8a4f-4c2e-9d57-0a1b2c3d4e5f";
const NOW = new Date("2026-12-13T10:00:00.000Z");
const mk = (over: Partial<DecisionDeps> = {}): DecisionDeps => ({
  isSuperadmin: async () => true,
  updatePending: vi.fn(async () => ({ data: [{ id: ID }], error: null })),
  now: () => NOW,
  ...over,
});

describe("decideVenue", () => {
  it("test_AS_043_approve_sets_trial_status", async () => {
    const d = mk();
    expect(await decideVenue(d, { venueId: ID, decision: "approve" })).toEqual({ ok: true, decision: "approve" });
    expect(d.updatePending).toHaveBeenCalledWith(ID, expect.objectContaining({ status: "trial" }));
  });
  it("test_AS_044_trial_ends_at_end_of_podgorica_day_30_days_after_approval", () => {
    // 2026-12-13 10:00Z = 11:00 u Podgorici; +30 dana = 2027-01-12; kraj dana = 23:59:59.999 CET = 22:59:59.999Z
    expect(trialEndsFrom(NOW)).toBe("2027-01-12T22:59:59.999Z");
    expect(decisionPatch("approve", NOW).trial_ends_at).toBe("2027-01-12T22:59:59.999Z");
  });
  it("test_AS_044_trial_end_is_by_podgorica_calendar_day_not_utc_and_dst_safe", () => {
    // 23:30Z je već sljedeći dan u Podgorici (00:30 CET): dan odobrenja je 14.12.
    expect(trialEndsFrom(new Date("2026-12-13T23:30:00Z"))).toBe("2027-01-13T22:59:59.999Z");
    // preko ljetnog računanja vremena: 2027-03-10 + 30 dana = 2027-04-09 (CEST, +02:00)
    expect(trialEndsFrom(new Date("2027-03-10T12:00:00Z"))).toBe("2027-04-09T21:59:59.999Z");
  });
  it("test_AS_045_reject_sets_rejected_and_touches_no_other_field", async () => {
    const d = mk();
    expect(await decideVenue(d, { venueId: ID, decision: "reject" })).toEqual({ ok: true, decision: "reject" });
    expect(d.updatePending).toHaveBeenCalledWith(ID, { status: "rejected" });
  });
  it("test_AS_045_failure_non_superadmin_forbidden_and_no_write", async () => {
    const d = mk({ isSuperadmin: async () => false });
    expect(await decideVenue(d, { venueId: ID, decision: "reject" })).toEqual({ ok: false, error: "forbidden" });
    expect(d.updatePending).not.toHaveBeenCalled();
  });
  it.each([[{ venueId: "x", decision: "approve" }], [{ venueId: ID, decision: "delete" }], [null], [{}]])(
    "test_AS_043_failure_invalid_input_%#",
    async (raw) => {
      const d = mk();
      expect(await decideVenue(d, raw)).toEqual({ ok: false, error: "invalidInput" });
      expect(d.updatePending).not.toHaveBeenCalled();
    },
  );
  it("test_AS_043_failure_already_decided_returns_notPending", async () => {
    const d = mk({ updatePending: async () => ({ data: [], error: null }) });
    expect(await decideVenue(d, { venueId: ID, decision: "approve" })).toEqual({ ok: false, error: "notPending" });
  });
  it("test_AS_043_failure_network_error_returns_generic", async () => {
    const d = mk({ updatePending: async () => ({ data: null, error: new Error("net") }) });
    expect(await decideVenue(d, { venueId: ID, decision: "approve" })).toEqual({ ok: false, error: "generic" });
  });
});
