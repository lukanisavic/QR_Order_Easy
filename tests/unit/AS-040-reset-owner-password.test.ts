import { describe, expect, it, vi } from "vitest";
import { resetOwnerPassword, type ResetOwnerPasswordDeps } from "@/lib/admin/reset-owner-password";

const V = "11111111-1111-4111-8111-111111111111";
const deps = (o: Partial<ResetOwnerPasswordDeps> = {}) => ({
  isSuperadmin: vi.fn(async () => true),
  findOwnerId: vi.fn(async () => ({ data: "owner-1" as string | null, error: null as unknown })),
  setPassword: vi.fn(async () => ({ error: null as unknown })),
  revokeSessions: vi.fn(async () => ({ error: null as unknown })),
  ...o,
});
const input = { venueId: V, newPassword: "NovaLozinka-1", confirmPassword: "NovaLozinka-1" };

describe("resetOwnerPassword", () => {
  it("test_AS_040_superadmin_sets_new_password_for_that_venues_owner_only", async () => {
    const d = deps();
    expect(await resetOwnerPassword(d, input)).toEqual({ ok: true });
    expect(d.findOwnerId).toHaveBeenCalledWith(V);
    expect(d.setPassword).toHaveBeenCalledTimes(1);
    expect(d.setPassword).toHaveBeenCalledWith("owner-1", "NovaLozinka-1");
    expect(d.revokeSessions).toHaveBeenCalledWith("owner-1");
  });
  it("test_AS_040_failure_session_revoke_error_has_own_message_and_no_revoke_when_password_fails", async () => {
    expect(await resetOwnerPassword(deps({ revokeSessions: vi.fn(async () => ({ error: new Error("x") })) }), input)).toEqual({ ok: false, error: "sessionsNotRevoked" });
    const d = deps({ setPassword: vi.fn(async () => ({ error: new Error("x") })) });
    await resetOwnerPassword(d, input);
    expect(d.revokeSessions).not.toHaveBeenCalled();
  });
  it("test_AS_040_sessions_are_revoked_only_after_the_password_was_set", async () => {
    const order: string[] = [];
    const d = deps({
      setPassword: vi.fn(async () => (order.push("set"), { error: null as unknown })),
      revokeSessions: vi.fn(async () => (order.push("revoke"), { error: null as unknown })),
    });
    expect(await resetOwnerPassword(d, input)).toEqual({ ok: true });
    expect(order).toEqual(["set", "revoke"]);
  });
  it("test_AS_040_failure_non_superadmin_forbidden_and_nothing_touched", async () => {
    const d = deps({ isSuperadmin: vi.fn(async () => false) });
    expect(await resetOwnerPassword(d, input)).toEqual({ ok: false, error: "forbidden" });
    expect(d.findOwnerId).not.toHaveBeenCalled();
    expect(d.setPassword).not.toHaveBeenCalled();
    expect(d.revokeSessions).not.toHaveBeenCalled();
  });
  it.each([
    [{ ...input, newPassword: "kratko", confirmPassword: "kratko" }, "passwordShort", "newPassword"],
    [{ ...input, newPassword: "a".repeat(73), confirmPassword: "a".repeat(73) }, "passwordLong", "newPassword"],
    [{ ...input, confirmPassword: "Drugo-12345" }, "mismatch", "confirmPassword"],
  ])("test_AS_040_failure_invalid_input_%#", async (raw, error, field) => {
    const d = deps();
    expect(await resetOwnerPassword(d, raw)).toEqual({ ok: false, error, field });
    expect(d.setPassword).not.toHaveBeenCalled();
  });
  it("test_AS_040_failure_bad_venue_id_invalid_input", async () => {
    const d = deps();
    const r = await resetOwnerPassword(d, { ...input, venueId: "x" });
    expect(r).toMatchObject({ ok: false, error: "invalidInput" });
    expect(d.setPassword).not.toHaveBeenCalled();
  });
  it("test_AS_040_failure_venue_without_owner", async () => {
    const d = deps({ findOwnerId: vi.fn(async () => ({ data: null, error: null })) });
    expect(await resetOwnerPassword(d, input)).toEqual({ ok: false, error: "noOwner" });
    expect(d.setPassword).not.toHaveBeenCalled();
  });
  it("test_AS_040_failure_network_error_is_generic", async () => {
    expect(await resetOwnerPassword(deps({ setPassword: vi.fn(async () => ({ error: new Error("net") })) }), input)).toEqual({ ok: false, error: "generic" });
    expect(await resetOwnerPassword(deps({ findOwnerId: vi.fn(async () => ({ data: null, error: new Error("x") })) }), input)).toEqual({ ok: false, error: "generic" });
  });
});
