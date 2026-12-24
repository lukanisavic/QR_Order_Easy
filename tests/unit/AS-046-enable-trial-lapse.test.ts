import { describe, expect, it } from "vitest";
import { changeVenuePlan, type PlanDeps, type VenuePlanPatch } from "@/lib/admin/venue-plan";

const ID = "11111111-1111-4111-8111-111111111111";
const NOW = new Date("2026-12-24T10:00:00Z");

function run(snapshot: { status: string; paid_until: string | null; trial_ends_at: string | null }, change: "enable" | "disable") {
  const patches: VenuePlanPatch[] = [];
  const deps: PlanDeps = {
    isSuperadmin: async () => true,
    now: () => NOW,
    getVenue: async () => ({ data: snapshot, error: null }),
    update: async (_i, patch) => {
      patches.push(patch);
      return { data: [{ id: ID }], error: null };
    },
  };
  return changeVenuePlan(deps, { venueId: ID, change }).then((r) => ({ r, patches }));
}

describe("re-enable gives a usable trial (F194)", () => {
  it("test_AS_046_enable_with_expired_trial_end_issues_fresh_30_day_trial", async () => {
    const { r, patches } = await run({ status: "disabled", paid_until: null, trial_ends_at: "2026-11-01T22:59:59Z" }, "enable");
    expect(r.ok).toBe(true);
    expect(patches).toHaveLength(1);
    const p = patches[0] as { status: string; trial_ends_at?: string };
    expect(p.status).toBe("trial");
    // 30 dana od 24.12. = 23.01.2027 (kraj dana u Podgorici)
    expect(new Date(p.trial_ends_at!).getTime()).toBeGreaterThan(Date.parse("2027-01-22T00:00:00Z"));
    expect(new Date(p.trial_ends_at!).getTime()).toBeLessThan(Date.parse("2027-01-24T00:00:00Z"));
  });
  it("test_AS_046_enable_with_missing_trial_end_issues_fresh_trial", async () => {
    const { patches } = await run({ status: "disabled", paid_until: "2020-01-01", trial_ends_at: null }, "enable");
    expect((patches[0] as { trial_ends_at?: string }).trial_ends_at).toBeTruthy();
  });
  it("test_AS_046_enable_with_running_trial_keeps_old_end_date", async () => {
    const { patches } = await run({ status: "disabled", paid_until: null, trial_ends_at: "2027-01-05T22:59:59Z" }, "enable");
    expect(patches[0]).toEqual({ status: "trial" });
  });
  it("test_AS_049_enable_with_future_paid_until_returns_active_without_touching_trial", async () => {
    const { patches } = await run({ status: "disabled", paid_until: "2027-06-30", trial_ends_at: "2026-01-01T00:00:00Z" }, "enable");
    expect(patches[0]).toEqual({ status: "active" });
  });
  it("test_AS_049_lapsed_paid_plan_is_not_auto_changed_by_disable_or_reads", async () => {
    // Odluka F194: istek paid_until ne mijenja pristup (isto kao istekla proba, AS-160); status mijenja samo superadmin.
    const { r, patches } = await run({ status: "active", paid_until: "2026-01-01", trial_ends_at: null }, "disable");
    expect(r.ok).toBe(true);
    expect(patches).toEqual([{ status: "disabled" }]);
  });
});
