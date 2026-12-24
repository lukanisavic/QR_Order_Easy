import { describe, expect, it } from "vitest";
import { changeVenuePlan, type PlanDeps } from "@/lib/admin/venue-plan";

const FAR_PAID = `${new Date().getUTCFullYear() + 5}-06-30`; // F177: gornja granica "plaćeno do" je 10 godina

const ID = "11111111-1111-4111-8111-111111111111";
type Row = { status: string; paid_until: string | null };

/**
 * Test-owned tablica dozvoljenih prelaza (AS-046/AS-049), NEZAVISNA od ALLOWED_FROM u kodu:
 * iz kojeg statusa smije koja promjena. Fake baza ispod ne koristi listu koju kod prosljeđuje.
 */
const TRANSITIONS: Record<"disable" | "enable" | "markPaid", string[]> = {
  disable: ["trial", "active"],
  enable: ["disabled"],
  markPaid: ["trial", "active"],
};
const CHANGE_OF_PATCH = (p: { status: string; paid_until?: string }) => (p.status === "disabled" ? "disable" : p.paid_until ? "markPaid" : "enable") as keyof typeof TRANSITIONS;

/** Stateful fake baze: UPDATE se primjenjuje samo ako je prelaz dozvoljen PO TESTOVOJ tablici (ne po listi iz koda). */
function db(initial: Row, now = new Date("2026-12-13T10:00:00Z"), staleRead?: Row) {
  const row = { ...initial };
  const deps: PlanDeps = {
    isSuperadmin: async () => true,
    now: () => now,
    getVenue: async () => ({ data: { ...(staleRead ?? row) }, error: null }),
    update: async (_id, patch, from) => {
      void _id;
      if (!TRANSITIONS[CHANGE_OF_PATCH(patch)].includes(row.status)) return { data: [], error: null };
      // lista koju kod šalje mora biti baš ona iz tablice (inače bi zaštita od trke bila pokvarena)
      expect([...from].sort()).toEqual([...TRANSITIONS[CHANGE_OF_PATCH(patch)]].sort());
      Object.assign(row, patch);
      return { data: [{ id: ID }], error: null };
    },
  };
  return { row, deps };
}

describe("plan state machine (resulting DB state)", () => {
  it("test_AS_049_mark_paid_on_disabled_venue_is_rejected_and_stays_disabled", async () => {
    const { row, deps } = db({ status: "disabled", paid_until: null });
    expect(await changeVenuePlan(deps, { venueId: ID, change: "markPaid", paidUntil: FAR_PAID })).toEqual({ ok: false, error: "notChangeable" });
    expect(row).toEqual({ status: "disabled", paid_until: null });
  });
  it("test_AS_049_mark_paid_with_past_date_is_rejected", async () => {
    const { row, deps } = db({ status: "trial", paid_until: null });
    expect(await changeVenuePlan(deps, { venueId: ID, change: "markPaid", paidUntil: "2026-12-12" })).toEqual({ ok: false, error: "invalidDate" });
    expect(row).toEqual({ status: "trial", paid_until: null });
  });
  it("test_AS_049_mark_paid_today_in_podgorica_is_accepted", async () => {
    // 23:30 UTC 13.12. je već 14.12. u Podgorici; "danas" je 2026-12-14
    const now = new Date("2026-12-13T23:30:00Z");
    const a = db({ status: "trial", paid_until: null }, now);
    expect(await changeVenuePlan(a.deps, { venueId: ID, change: "markPaid", paidUntil: "2026-12-13" })).toEqual({ ok: false, error: "invalidDate" });
    const b = db({ status: "trial", paid_until: null }, now);
    expect((await changeVenuePlan(b.deps, { venueId: ID, change: "markPaid", paidUntil: "2026-12-14" })).ok).toBe(true);
    expect(b.row).toEqual({ status: "active", paid_until: "2026-12-14" });
  });
  it("test_AS_049_mark_paid_from_trial_and_active_sets_active", async () => {
    for (const status of ["trial", "active"]) {
      const { row, deps } = db({ status, paid_until: null });
      expect((await changeVenuePlan(deps, { venueId: ID, change: "markPaid", paidUntil: FAR_PAID })).ok).toBe(true);
      expect(row).toEqual({ status: "active", paid_until: FAR_PAID });
    }
  });
  it("test_AS_046_disable_only_from_trial_or_active", async () => {
    for (const status of ["trial", "active"]) {
      const { row, deps } = db({ status, paid_until: null });
      expect((await changeVenuePlan(deps, { venueId: ID, change: "disable" })).ok).toBe(true);
      expect(row.status).toBe("disabled");
    }
    for (const status of ["disabled", "pending", "rejected"]) {
      const { row, deps } = db({ status, paid_until: null });
      expect(await changeVenuePlan(deps, { venueId: ID, change: "disable" })).toEqual({ ok: false, error: "notChangeable" });
      expect(row.status).toBe(status);
    }
  });
  it("test_AS_046_enable_with_expired_paid_until_goes_to_trial", async () => {
    const { row, deps } = db({ status: "disabled", paid_until: "2026-12-12" });
    expect((await changeVenuePlan(deps, { venueId: ID, change: "enable" })).ok).toBe(true);
    expect(row.status).toBe("trial");
  });
  it("test_AS_046_enable_with_paid_until_today_or_later_goes_to_active", async () => {
    for (const paid of ["2026-12-13", "2999-01-01"]) {
      const { row, deps } = db({ status: "disabled", paid_until: paid });
      expect((await changeVenuePlan(deps, { venueId: ID, change: "enable" })).ok).toBe(true);
      expect(row.status).toBe("active");
    }
  });
  it("test_AS_046_enable_on_already_active_venue_does_not_downgrade", async () => {
    const { row, deps } = db({ status: "active", paid_until: "2999-01-01" });
    expect(await changeVenuePlan(deps, { venueId: ID, change: "enable" })).toEqual({ ok: false, error: "notChangeable" });
    expect(row).toEqual({ status: "active", paid_until: "2999-01-01" });
  });
  it("test_AS_046_summer_time_boundary_podgorica_is_utc_plus_two", async () => {
    // 2026-07-13T22:30Z je 00:30 14.7. u Podgorici (CEST), pa je "danas" 2026-07-14
    const now = new Date("2026-07-13T22:30:00Z");
    const a = db({ status: "trial", paid_until: null }, now);
    expect(await changeVenuePlan(a.deps, { venueId: ID, change: "markPaid", paidUntil: "2026-07-13" })).toEqual({ ok: false, error: "invalidDate" });
    const b = db({ status: "trial", paid_until: null }, now);
    expect((await changeVenuePlan(b.deps, { venueId: ID, change: "markPaid", paidUntil: "2026-07-14" })).ok).toBe(true);
    // zimi (CET) 22:30Z je tek 23:30 istog dana, pa je 13.1. još "danas"
    const w = db({ status: "trial", paid_until: null }, new Date("2026-01-13T22:30:00Z"));
    expect(await changeVenuePlan(w.deps, { venueId: ID, change: "markPaid", paidUntil: "2026-01-12" })).toEqual({ ok: false, error: "invalidDate" });
    expect((await changeVenuePlan(w.deps, { venueId: ID, change: "markPaid", paidUntil: "2026-01-13" })).ok).toBe(true);
  });
  it("test_AS_046_non_superadmin_gets_forbidden_even_with_invalid_date", async () => {
    const { row, deps } = db({ status: "trial", paid_until: null });
    deps.isSuperadmin = async () => false;
    expect(await changeVenuePlan(deps, { venueId: ID, change: "markPaid", paidUntil: "2020-01-01" })).toEqual({ ok: false, error: "forbidden" });
    expect(await changeVenuePlan(deps, { venueId: ID, change: "markPaid", paidUntil: "nije-datum" })).toEqual({ ok: false, error: "forbidden" });
    expect(row).toEqual({ status: "trial", paid_until: null });
  });
  it("test_AS_046_stale_tab_enable_loses_race_and_leaves_status_untouched", async () => {
    // pročitano kao disabled, ali je u međuvremenu postao active
    const { row, deps } = db({ status: "active", paid_until: "2999-01-01" }, undefined, { status: "disabled", paid_until: "2999-01-01" });
    expect(await changeVenuePlan(deps, { venueId: ID, change: "enable" })).toEqual({ ok: false, error: "notChangeable" });
    expect(row.status).toBe("active");
  });
});
