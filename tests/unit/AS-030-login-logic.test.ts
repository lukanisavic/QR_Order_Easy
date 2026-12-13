// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { DUMMY_LOGIN_EMAIL, login, resolveLoginEmail, safeNext } from "@/lib/auth/login";

function fakeAdmin(profile: { id: string } | null, email: string | null, opts: { profErr?: boolean } = {}) {
  return {
    from: () => ({
      select: () => ({
        eq: vi.fn(() => ({ maybeSingle: async () => ({ data: profile, error: opts.profErr ? new Error("x") : null }) })),
      }),
    }),
    auth: { admin: { getUserById: async () => ({ data: { user: email ? { email } : null }, error: null }) } },
  } as never;
}

describe("login logika", () => {
  it("test_AS_030_username_resolves_to_internal_staff_email_and_signs_in", async () => {
    const signIn = vi.fn().mockResolvedValue({ error: null });
    const r = await login(fakeAdmin({ id: "u" }, "pera@staff.qr-order-easy.invalid"), signIn, { identifier: " Pera ", password: "pw" });
    expect(r).toEqual({ ok: true, data: { next: "/panel" } });
    expect(signIn).toHaveBeenCalledWith({ email: "pera@staff.qr-order-easy.invalid", password: "pw" });
  });
  it("test_AS_030_password_over_72_bytes_gives_passwordLong_without_calling_sign_in", async () => {
    const signIn = vi.fn();
    const r = await login(fakeAdmin(null, null), signIn, { identifier: "a@b.c", password: "č".repeat(37) });
    expect(r).toEqual({ ok: false, error: "passwordLong" });
    expect(signIn).not.toHaveBeenCalled();
  });
  it("test_AS_031_identifier_with_at_is_used_as_email_without_lookup", async () => {
    const signIn = vi.fn().mockResolvedValue({ error: null });
    const admin = fakeAdmin(null, null, { profErr: true });
    const r = await login(admin, signIn, { identifier: "Owner@Example.com", password: "pw" }, "/panel/menu");
    expect(r).toEqual({ ok: true, data: { next: "/panel/menu" } });
    expect(signIn).toHaveBeenCalledWith({ email: "owner@example.com", password: "pw" });
  });
  it("test_AS_032_unknown_user_wrong_password_and_empty_input_give_same_error", async () => {
    const bad = vi.fn().mockResolvedValue({ error: { status: 400, code: "invalid_credentials" } });
    const unknown = await login(fakeAdmin(null, null), bad, { identifier: "nema", password: "pw" });
    const wrongPw = await login(fakeAdmin({ id: "u" }, "a@b.c"), bad, { identifier: "ima", password: "pw" });
    const emailWrong = await login(fakeAdmin(null, null), bad, { identifier: "a@b.c", password: "pw" });
    const empty = await login(fakeAdmin(null, null), bad, { identifier: "", password: "" });
    const noEmail = await login(fakeAdmin({ id: "u" }, null), bad, { identifier: "ima", password: "pw" });
    for (const r of [unknown, wrongPw, emailWrong, empty, noEmail]) expect(r).toEqual({ ok: false, error: "invalidCredentials" });
    expect(bad).toHaveBeenCalledTimes(4);
  });
  it("test_AS_032_server_failure_gives_generic_and_lookup_error_throws", async () => {
    const down = vi.fn().mockResolvedValue({ error: { status: 503 } });
    expect(await login(fakeAdmin({ id: "u" }, "a@b.c"), down, { identifier: "ima", password: "pw" })).toEqual({ ok: false, error: "generic" });
    await expect(resolveLoginEmail(fakeAdmin(null, null, { profErr: true }), "ima")).rejects.toBeTruthy();
  });
  it("test_AS_032_signIn_called_exactly_once_for_unknown_user_wrong_password_and_good_login", async () => {
    const fail = () => vi.fn().mockResolvedValue({ error: { status: 400, code: "invalid_credentials" } });
    const s1 = fail();
    const s2 = fail();
    const s3 = vi.fn().mockResolvedValue({ error: null });
    const unknown = await login(fakeAdmin(null, null), s1, { identifier: "nema", password: "pw" });
    const wrong = await login(fakeAdmin({ id: "u" }, "a@b.c"), s2, { identifier: "ima", password: "pw" });
    const good = await login(fakeAdmin({ id: "u" }, "a@b.c"), s3, { identifier: "ima", password: "pw" });
    expect(s1).toHaveBeenCalledTimes(1);
    expect(s2).toHaveBeenCalledTimes(1);
    expect(s3).toHaveBeenCalledTimes(1);
    expect(s1).toHaveBeenCalledWith({ email: DUMMY_LOGIN_EMAIL, password: "pw" });
    expect(unknown).toStrictEqual(wrong);
    expect(unknown).toStrictEqual({ ok: false, error: "invalidCredentials" });
    expect(good.ok).toBe(true);
  });
  it("test_AS_032_rate_limit_and_network_errors_are_not_reported_as_wrong_credentials", async () => {
    const rate = vi.fn().mockResolvedValue({ error: { status: 429, code: "over_request_rate_limit" } });
    expect(await login(fakeAdmin(null, null), rate, { identifier: "nema", password: "pw" })).toEqual({ ok: false, error: "tooManyAttempts" });
    const net = vi.fn().mockResolvedValue({ error: { status: 0, code: undefined } });
    expect(await login(fakeAdmin({ id: "u" }, "a@b.c"), net, { identifier: "ima", password: "pw" })).toEqual({ ok: false, error: "generic" });
    const thrown = vi.fn().mockRejectedValue(new Error("fetch failed"));
    expect(await login(fakeAdmin({ id: "u" }, "a@b.c"), thrown, { identifier: "ima", password: "pw" })).toEqual({ ok: false, error: "generic" });
  });
  it("test_AS_030_safe_next_accepts_only_same_origin_relative_paths", () => {
    expect(safeNext("/panel/menu?x=1")).toBe("/panel/menu?x=1");
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "", undefined, 5, "/a\nb"])
      expect(safeNext(bad)).toBe("/panel");
  });
});
