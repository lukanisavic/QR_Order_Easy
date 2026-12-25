import { describe, expect, it, vi } from "vitest";
import { changePassword, validateChangePassword, type PasswordAuth } from "@/lib/auth/change-password";
import { registerSchema } from "@/lib/auth/register-schema";
import sr from "../../messages/sr.json";
import en from "../../messages/en.json";

function auth(over: Partial<PasswordAuth> = {}): PasswordAuth & { verify: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> } {
  return {
    getUser: async () => ({ id: "u1", email: "vlasnik@example.test" }),
    verify: vi.fn(async () => ({ error: null })),
    update: vi.fn(async () => ({ error: null })),
    revokeOthers: vi.fn(async () => ({ error: null })),
    ...over,
  } as never;
}
const ok = { currentPassword: "staraLozinka1", newPassword: "novaLozinka22", confirmPassword: "novaLozinka22" };

describe("F018 promjena sopstvene lozinke", () => {
  it("test_AS_161_owner_can_change_own_password_after_reauthentication", async () => {
    const a = auth();
    expect(await changePassword(a, ok)).toEqual({ ok: true });
    expect(a.verify).toHaveBeenCalledWith("vlasnik@example.test", "staraLozinka1");
    expect(a.update).toHaveBeenCalledWith("novaLozinka22");
    expect(a.verify.mock.invocationCallOrder[0]).toBeLessThan(a.update.mock.invocationCallOrder[0]);
  });
  it("test_AS_161_wrong_current_password_is_rejected_and_nothing_is_updated", async () => {
    const a = auth({ verify: vi.fn(async () => ({ error: { status: 400, code: "invalid_credentials" } })) });
    expect(await changePassword(a, ok)).toEqual({ ok: false, error: "wrongCurrent", field: "currentPassword" });
    expect(a.update).not.toHaveBeenCalled();
  });
  it("test_AS_161_no_session_is_forbidden_and_nothing_is_verified_or_updated", async () => {
    const a = auth({ getUser: async () => null });
    expect(await changePassword(a, ok)).toEqual({ ok: false, error: "forbidden" });
    expect(a.verify).not.toHaveBeenCalled();
    expect(a.update).not.toHaveBeenCalled();
  });
  it("test_AS_161_invalid_input_never_reaches_auth", async () => {
    const a = auth();
    expect(await changePassword(a, { ...ok, newPassword: "kratka", confirmPassword: "kratka" })).toMatchObject({ error: "passwordShort", field: "newPassword" });
    expect(await changePassword(a, { ...ok, confirmPassword: "drugacija123" })).toMatchObject({ error: "mismatch", field: "confirmPassword" });
    expect(await changePassword(a, { ...ok, currentPassword: "" })).toMatchObject({ error: "currentRequired", field: "currentPassword" });
    expect(await changePassword(a, { ...ok, newPassword: "x".repeat(73), confirmPassword: "x".repeat(73) })).toMatchObject({ error: "passwordLong" });
    expect(await changePassword(a, { ...ok, newPassword: ok.currentPassword, confirmPassword: ok.currentPassword })).toMatchObject({ error: "sameAsCurrent" });
    expect(a.verify).not.toHaveBeenCalled();
    expect(a.update).not.toHaveBeenCalled();
  });
  it("test_AS_161_min_length_matches_registration_eight_chars", () => {
    expect(validateChangePassword({ ...ok, newPassword: "1234567", confirmPassword: "1234567" }).ok).toBe(false);
    expect(validateChangePassword({ ...ok, newPassword: "12345678", confirmPassword: "12345678" }).ok).toBe(true);
  });
  it("test_AS_161_length_rules_are_the_same_as_registration_schema", () => {
    for (const len of [7, 8, 72, 73]) {
      const pw = "a".repeat(len);
      const reg = registerSchema.shape.password.safeParse(pw).success;
      const chg = validateChangePassword({ currentPassword: "stara-lozinka-x", newPassword: pw, confirmPassword: pw }).ok;
      expect(chg).toBe(reg);
    }
  });
  it("test_AS_161_new_password_over_72_bytes_gives_passwordLong_even_with_diacritics_under_72_chars", () => {
    const pw = "č".repeat(37);
    expect(validateChangePassword({ currentPassword: "stara-lozinka-x", newPassword: pw, confirmPassword: pw })).toMatchObject({
      ok: false,
      error: "passwordLong",
      field: "newPassword",
    });
    const pw72 = "č".repeat(36);
    expect(validateChangePassword({ currentPassword: "stara-lozinka-x", newPassword: pw72, confirmPassword: pw72 }).ok).toBe(true);
  });
  it("test_AS_161_429_and_network_errors_on_reauth_are_generic_not_wrong_password", async () => {
    for (const error of [{ status: 429, code: "over_request_rate_limit" }, { status: 0 }, {}, { status: 502 }]) {
      const a = auth({ verify: vi.fn(async () => ({ error })) });
      expect(await changePassword(a, ok)).toEqual({ ok: false, error: "generic" });
      expect(a.update).not.toHaveBeenCalled();
    }
  });
  it("test_AS_161_other_sessions_revoked_only_after_successful_update", async () => {
    const a = auth();
    await changePassword(a, ok);
    expect(a.revokeOthers).toHaveBeenCalledTimes(1);
    const b = auth({ update: vi.fn(async () => ({ error: { status: 500 } })) });
    await changePassword(b, ok);
    expect(b.revokeOthers).not.toHaveBeenCalled();
  });
  it.each([
    ["returns an error", async () => ({ error: { status: 500 } })],
    [
      "throws",
      async () => {
        throw new Error("network");
      },
    ],
  ])("test_AS_161_password_is_reported_changed_when_session_revocation_%s", async (_n, revoke) => {
    const onRevokeFailed = vi.fn();
    const a = auth({ revokeOthers: vi.fn(revoke as PasswordAuth["revokeOthers"]), onRevokeFailed });
    expect(await changePassword(a, ok)).toEqual({ ok: true, sessionsKept: true });
    expect(onRevokeFailed).toHaveBeenCalledTimes(1);
  });
  it("test_AS_161_server_failures_map_to_generic_or_field_errors", async () => {
    expect(await changePassword(auth({ verify: vi.fn(async () => ({ error: { status: 503 } })) }), ok)).toEqual({ ok: false, error: "generic" });
    expect(await changePassword(auth({ update: vi.fn(async () => ({ error: { code: "same_password" } })) }), ok)).toMatchObject({ error: "sameAsCurrent" });
    expect(await changePassword(auth({ update: vi.fn(async () => ({ error: { code: "weak_password" } })) }), ok)).toMatchObject({ error: "passwordShort" });
    expect(await changePassword(auth({ update: vi.fn(async () => ({ error: { status: 500 } })) }), ok)).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_161_messages_exist_in_sr_and_en_for_every_error", () => {
    for (const m of [sr, en]) {
      for (const k of ["currentRequired", "passwordShort", "passwordLong", "mismatch", "sameAsCurrent", "wrongCurrent", "forbidden", "generic"])
        expect((m.Account.errors as Record<string, string>)[k]).toBeTruthy();
      expect(m.Account.success).toBeTruthy();
      expect(m.Areas.changePassword).toBeTruthy();
    }
  });
});
