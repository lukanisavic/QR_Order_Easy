// F064: logika nove lozinke i uklanjanja zaposlenog (admin klijent je lažan, grane greške).
import { beforeEach, describe, expect, it, vi } from "vitest";

const sentry = vi.hoisted(() => vi.fn());
vi.mock("@sentry/nextjs", () => ({ captureException: sentry }));
import { removeStaff, setStaffPassword } from "@/lib/auth/staff";

const ID = "11111111-1111-4111-8111-111111111111";
const mk = (profile: { data: unknown; error?: unknown }, upd: unknown = { error: null }, del: unknown = { error: null }, rev: unknown = { error: null }) => {
  const calls = { upd: vi.fn(async () => upd), del: vi.fn(async () => del), rpcArgs: [] as unknown[], rpc: vi.fn(async () => rev) };
  const q: Record<string, unknown> = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: profile.data, error: profile.error ?? null }) };
  return { calls, admin: { from: () => q, rpc: (...a: unknown[]) => { calls.rpcArgs.push(a); return calls.rpc(); }, auth: { admin: { updateUserById: calls.upd, deleteUser: calls.del } } } as never };
};
const own = { id: ID, role: "staff", venue_id: "v1" };
const actor = { venueId: "v1" };
beforeEach(() => sentry.mockClear());

describe("F064 setStaffPassword", () => {
  it("test_AS_146_owner_sets_new_password_for_own_staff", async () => {
    const { admin, calls } = mk({ data: own });
    expect(await setStaffPassword(admin, actor, ID, "Nova-lozinka-1")).toEqual({ ok: true });
    expect(calls.upd).toHaveBeenCalledWith(ID, { password: "Nova-lozinka-1" });
  });
  it("test_AS_146_new_password_signs_staff_out_of_all_devices_and_failure_is_reported", async () => {
    const { admin, calls } = mk({ data: own });
    await setStaffPassword(admin, actor, ID, "Nova-lozinka-1");
    expect(calls.rpcArgs).toEqual([["revoke_user_sessions", { p_user_id: ID }]]);
    // F177: promjena lozinke se ne poništava; neuspjela odjava = jedan ponovni pokušaj, pa uspjeh s upozorenjem
    const bad = mk({ data: own }, { error: null }, { error: null }, { error: { m: 3 } });
    expect(await setStaffPassword(bad.admin, actor, ID, "Nova-lozinka-1")).toEqual({ ok: true, warning: "sessionsNotRevoked" });
    expect(bad.calls.rpc).toHaveBeenCalledTimes(2);
    expect(sentry).toHaveBeenCalledTimes(1);
    // odbijen zahtjev nikoga ne odjavljuje
    const rejected = mk({ data: { ...own, venue_id: "v2" } });
    await setStaffPassword(rejected.admin, actor, ID, "Nova-lozinka-1");
    await setStaffPassword(rejected.admin, actor, ID, "kratko");
    expect(rejected.calls.rpc).not.toHaveBeenCalled();
  });
  it("test_AS_146_short_and_long_password_rejected_without_calls", async () => {
    const { admin, calls } = mk({ data: own });
    expect(await setStaffPassword(admin, actor, ID, "kratko")).toEqual({ ok: false, error: "passwordShort", field: "password" });
    expect(await setStaffPassword(admin, actor, ID, "a".repeat(200))).toEqual({ ok: false, error: "passwordLong", field: "password" });
    expect(await setStaffPassword(admin, actor, ID, 5)).toMatchObject({ ok: false, field: "password" });
    expect(calls.upd).not.toHaveBeenCalled();
  });
  it("test_AS_146_non_owner_forbidden_other_venue_staff_owner_and_unknown_are_not_found", async () => {
    expect(await setStaffPassword(mk({ data: own }).admin, null, ID, "Nova-lozinka-1")).toEqual({ ok: false, error: "forbidden" });
    for (const data of [{ ...own, venue_id: "v2" }, { ...own, role: "owner" }, null]) {
      const { admin, calls } = mk({ data });
      expect(await setStaffPassword(admin, actor, ID, "Nova-lozinka-1")).toEqual({ ok: false, error: "notFound" });
      expect(calls.upd).not.toHaveBeenCalled();
    }
    expect(await setStaffPassword(mk({ data: own }).admin, actor, "nije-uuid", "Nova-lozinka-1")).toEqual({ ok: false, error: "notFound" });
  });
  it("test_AS_146_lookup_and_update_failures_are_generic_and_reported", async () => {
    expect(await setStaffPassword(mk({ data: null, error: { m: 1 } }).admin, actor, ID, "Nova-lozinka-1")).toEqual({ ok: false, error: "generic" });
    expect(await setStaffPassword(mk({ data: own }, { error: { m: 2 } }).admin, actor, ID, "Nova-lozinka-1")).toEqual({ ok: false, error: "generic" });
    expect(sentry).toHaveBeenCalledTimes(2);
  });
});

describe("F064 removeStaff", () => {
  it("test_AS_147_owner_removes_own_staff_by_deleting_the_account", async () => {
    const { admin, calls } = mk({ data: own });
    expect(await removeStaff(admin, actor, ID)).toEqual({ ok: true });
    expect(calls.del).toHaveBeenCalledWith(ID);
  });
  it("test_AS_147_forbidden_and_other_venue_never_delete", async () => {
    expect(await removeStaff(mk({ data: own }).admin, null, ID)).toEqual({ ok: false, error: "forbidden" });
    const { admin, calls } = mk({ data: { ...own, venue_id: "v2" } });
    expect(await removeStaff(admin, actor, ID)).toEqual({ ok: false, error: "notFound" });
    expect(calls.del).not.toHaveBeenCalled();
  });
  it("test_AS_147_delete_failure_is_generic_and_reported", async () => {
    expect(await removeStaff(mk({ data: own }, undefined, { error: { m: 1 } }).admin, actor, ID)).toEqual({ ok: false, error: "generic" });
    expect(sentry).toHaveBeenCalled();
  });
});
