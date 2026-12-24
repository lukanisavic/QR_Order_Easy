import { describe, expect, it, vi } from "vitest";
import { changeVenuePlan, enableStatus, isRealDate, type PlanDeps } from "@/lib/admin/venue-plan";

const FAR_PAID = `${new Date().getUTCFullYear() + 5}-06-30`; // F177: gornja granica "plaćeno do" je 10 godina

const ID = "11111111-1111-4111-8111-111111111111";
const mk = (o: Partial<PlanDeps> = {}, venue: { status: string; paid_until: string | null } | null = { status: "trial", paid_until: null }): PlanDeps => ({
  isSuperadmin: async () => true,
  getVenue: async () => ({ data: venue, error: null }),
  update: vi.fn(async () => ({ data: [{ id: ID }], error: null })),
  ...o,
});

describe("changeVenuePlan", () => {
  it("test_AS_046_disable_changes_only_status", async () => {
    const d = mk();
    expect(await changeVenuePlan(d, { venueId: ID, change: "disable" })).toEqual({ ok: true, change: "disable" });
    expect(d.update).toHaveBeenCalledWith(ID, { status: "disabled" }, ["trial", "active"]);
  });
  it("test_AS_048_enable_restores_trial_or_active_without_touching_data", async () => {
    const d = mk({}, { status: "disabled", paid_until: null });
    await changeVenuePlan(d, { venueId: ID, change: "enable" });
    expect(d.update).toHaveBeenCalledWith(ID, { status: "trial", trial_ends_at: expect.any(String) }, expect.any(Array));
    const d2 = mk({}, { status: "disabled", paid_until: "2999-01-01" });
    await changeVenuePlan(d2, { venueId: ID, change: "enable" });
    expect(d2.update).toHaveBeenCalledWith(ID, { status: "active" }, expect.any(Array));
    expect(enableStatus(null, "2026-12-13")).toBe("trial");
  });
  it("test_AS_049_mark_paid_sets_active_and_paid_until", async () => {
    const d = mk();
    const r = await changeVenuePlan(d, { venueId: ID, change: "markPaid", paidUntil: FAR_PAID });
    expect(r).toEqual({ ok: true, change: "markPaid" });
    expect(d.update).toHaveBeenCalledWith(ID, { status: "active", paid_until: FAR_PAID }, expect.any(Array));
  });
  it("test_AS_187_mark_paid_rejects_a_past_date_accepts_today_in_podgorica", async () => {
    const now = () => new Date("2026-12-22T22:30:00Z"); // 23:30 u Podgorici, 22.12.
    const past = mk({ now });
    expect(await changeVenuePlan(past, { venueId: ID, change: "markPaid", paidUntil: "2026-12-21" })).toEqual({ ok: false, error: "invalidDate" });
    expect(await changeVenuePlan(past, { venueId: ID, change: "markPaid", paidUntil: "2020-01-01" })).toEqual({ ok: false, error: "invalidDate" });
    expect(past.update).not.toHaveBeenCalled();
    const today = mk({ now });
    expect(await changeVenuePlan(today, { venueId: ID, change: "markPaid", paidUntil: "2026-12-22" })).toEqual({ ok: true, change: "markPaid" });
    expect(today.update).toHaveBeenCalledWith(ID, { status: "active", paid_until: "2026-12-22" }, expect.any(Array));
    // posle ponoći u Podgorici je "danas" već 23.12., pa 22.12. više nije dozvoljen
    const late = mk({ now: () => new Date("2026-12-22T23:30:00Z") });
    expect(await changeVenuePlan(late, { venueId: ID, change: "markPaid", paidUntil: "2026-12-22" })).toEqual({ ok: false, error: "invalidDate" });
  });
  it("test_AS_049_failure_invalid_dates_rejected_without_update", async () => {
    for (const paidUntil of ["", "31.12.2027", "2027-02-30"]) {
      const d = mk();
      expect(await changeVenuePlan(d, { venueId: ID, change: "markPaid", paidUntil })).toEqual({ ok: false, error: "invalidDate" });
      expect(d.update).not.toHaveBeenCalled();
    }
    expect(isRealDate("2028-02-29")).toBe(true);
  });
  it("test_AS_046_failure_invalid_input_forbidden_notchangeable_generic", async () => {
    const d = mk();
    expect(await changeVenuePlan(d, { venueId: "x", change: "disable" })).toEqual({ ok: false, error: "invalidInput" });
    expect(await changeVenuePlan(d, { venueId: ID, change: "delete" })).toEqual({ ok: false, error: "invalidInput" });
    const f = mk({ isSuperadmin: async () => false });
    expect(await changeVenuePlan(f, { venueId: ID, change: "disable" })).toEqual({ ok: false, error: "forbidden" });
    expect(f.update).not.toHaveBeenCalled();
    for (const status of ["pending", "rejected", "active", "trial"]) {
      const p = mk({}, { status, paid_until: null });
      expect(await changeVenuePlan(p, { venueId: ID, change: "enable" })).toEqual({ ok: false, error: "notChangeable" });
      expect(p.update).not.toHaveBeenCalled();
    }
    expect(await changeVenuePlan(mk({}, null), { venueId: ID, change: "disable" })).toEqual({ ok: false, error: "notChangeable" });
    expect(await changeVenuePlan(mk({ getVenue: async () => ({ data: null, error: new Error("x") }) }), { venueId: ID, change: "disable" })).toEqual({ ok: false, error: "generic" });
    expect(await changeVenuePlan(mk({ update: async () => ({ data: null, error: new Error("x") }) }), { venueId: ID, change: "disable" })).toEqual({ ok: false, error: "generic" });
    expect(await changeVenuePlan(mk({ update: async () => ({ data: [], error: null }) }), { venueId: ID, change: "disable" })).toEqual({ ok: false, error: "notChangeable" });
  });
});
