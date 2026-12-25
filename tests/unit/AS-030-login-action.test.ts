// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  login: vi.fn(),
  signIn: vi.fn(),
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  capture: vi.fn(),
  access: vi.fn(),
}));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: m.access }));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
// Korisničko ime "marko" i email "marko@x.com" su isti nalog (resolveLoginEmail ih oba svodi na email).
// AS-032: ograničenje pokušaja to ne smije odati.
vi.mock("@/lib/auth/login", () => ({
  login: m.login,
  resolveLoginEmail: async (_a: unknown, id: string) => (id.includes("@") ? id.toLowerCase() : id.toLowerCase() === "marko" ? "marko@x.com" : null),
}));
const store = vi.hoisted(() => ({ rows: [] as { scope: string; key: string; ip: string }[], fail: false, ip: "1.1.1.1" }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: (n: string) => (n === "x-forwarded-for" ? store.ip : null) }) }));
// Mali in-memory model tri brojača iz SQL funkcija (pair/ip/key); stvarne funkcije pokriva živi test u AS-032-login-throttle.
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async (fn: string, a: Record<string, unknown>) => {
      if (store.fail) return { data: null, error: { message: "db down" } };
      if (fn === "auth_throttle_hit") {
        const rs = store.rows.filter((r) => r.scope === a.p_scope);
        const pair = rs.filter((r) => r.key === a.p_key && r.ip === a.p_ip).length;
        const blocked =
          pair >= (a.p_max_pair as number) ||
          rs.filter((r) => r.ip === a.p_ip).length >= (a.p_max_ip as number) ||
          (rs.filter((r) => r.key === a.p_key).length >= (a.p_max_key as number) && pair >= 1);
        if (!blocked) store.rows.push({ scope: a.p_scope as string, key: a.p_key as string, ip: a.p_ip as string });
        return { data: blocked, error: null };
      }
      if (fn === "auth_throttle_clear") store.rows = store.rows.filter((r) => !(r.scope === a.p_scope && r.key === a.p_key && r.ip === a.p_ip));
      if (fn === "auth_throttle_blocked") {
        const rs = store.rows.filter((r) => r.scope === a.p_scope);
        const blocked =
          rs.filter((r) => r.key === a.p_key && r.ip === a.p_ip).length >= (a.p_max_pair as number) ||
          rs.filter((r) => r.ip === a.p_ip).length >= (a.p_max_ip as number) ||
          rs.filter((r) => r.key === a.p_key).length >= (a.p_max_key as number);
        return { data: blocked, error: null };
      }
      return { data: null, error: null };
    },
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signInWithPassword: m.signIn } }) }));

import { loginAction } from "@/app/(auth)/prijava/actions";

function fd(o: Record<string, string>) {
  const f = new FormData();
  Object.entries(o).forEach(([k, v]) => f.set(k, v));
  return f;
}

describe("prijava: server action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.access.mockResolvedValue({ kind: "allowed", role: "owner", venueId: "v" });
  });
  it("test_AS_030_success_redirects_to_next", async () => {
    m.login.mockResolvedValue({ ok: true, data: { next: "/panel/x" } });
    await expect(loginAction(null, fd({ identifier: "pera", password: "pw", next: "/panel/x" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(m.redirect).toHaveBeenCalledWith("/panel/x");
    expect(m.login.mock.calls[0][2]).toEqual({ identifier: "pera", password: "pw" });
    expect(m.login.mock.calls[0][3]).toBe("/panel/x");
  });
  it("test_AS_032_failure_is_returned_without_redirect", async () => {
    m.login.mockResolvedValue({ ok: false, error: "invalidCredentials" });
    expect(await loginAction(null, fd({ identifier: "x", password: "y" }))).toEqual({ ok: false, error: "invalidCredentials" });
    expect(m.redirect).not.toHaveBeenCalled();
  });
  it("test_AS_032_unexpected_exception_goes_to_sentry_and_returns_generic", async () => {
    m.login.mockRejectedValue(new Error("network"));
    expect(await loginAction(null, fd({ identifier: "x", password: "y" }))).toEqual({ ok: false, error: "generic" });
    expect(m.capture).toHaveBeenCalled();
  });
  it("test_AS_034_superadmin_goes_to_admin_staff_to_osoblje_owner_to_panel", async () => {
    m.login.mockResolvedValue({ ok: true, data: { next: "/panel" } });
    m.access.mockResolvedValue({ kind: "superadmin" });
    await expect(loginAction(null, fd({ identifier: "a", password: "b" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(m.redirect).toHaveBeenLastCalledWith("/admin");
    m.access.mockResolvedValue({ kind: "allowed", role: "staff", venueId: "v" });
    await expect(loginAction(null, fd({ identifier: "a", password: "b" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(m.redirect).toHaveBeenLastCalledWith("/osoblje");
    m.access.mockResolvedValue({ kind: "allowed", role: "owner", venueId: "v" });
    await expect(loginAction(null, fd({ identifier: "a", password: "b" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(m.redirect).toHaveBeenLastCalledWith("/panel");
  });
  it("test_AS_034_pending_owner_goes_to_waiting_screen", async () => {
    m.login.mockResolvedValue({ ok: true, data: { next: "/panel" } });
    m.access.mockResolvedValue({ kind: "pending", role: "owner", venueId: "v" });
    await expect(loginAction(null, fd({ identifier: "a", password: "b" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(m.redirect).toHaveBeenLastCalledWith("/na-cekanju");
  });
  it("test_AS_032_exhausting_an_email_never_reveals_which_username_belongs_to_it", async () => {
    store.rows = [];
    m.login.mockResolvedValue({ ok: false, error: "invalidCredentials" });
    for (let i = 0; i < 10; i++) await loginAction(null, fd({ identifier: "Marko@x.com", password: "x" }));
    expect(await loginAction(null, fd({ identifier: "marko@x.com", password: "x" }))).toEqual({ ok: false, error: "tooManyAttempts" });
    // "marko" je nalog sa tim emailom, "nepostojeci" nije: odgovor mora biti isti
    const own = await loginAction(null, fd({ identifier: "marko", password: "x" }));
    const stranger = await loginAction(null, fd({ identifier: "nepostojeci", password: "x" }));
    expect(own).toEqual(stranger);
    expect(own).toEqual({ ok: false, error: "invalidCredentials" });
  });
  it("test_AS_032_one_address_stays_capped_across_username_and_email_spellings", async () => {
    store.rows = [];
    store.ip = "3.3.3.3";
    m.login.mockResolvedValue({ ok: false, error: "invalidCredentials" });
    for (let i = 0; i < 50; i++) await loginAction(null, fd({ identifier: `ime${i % 10}`, password: "x" }));
    m.login.mockClear();
    expect(await loginAction(null, fd({ identifier: "marko@x.com", password: "x" }))).toEqual({ ok: false, error: "tooManyAttempts" });
    expect(m.login).not.toHaveBeenCalled();
    store.ip = "1.1.1.1";
  });
  it("test_AS_032_action_blocks_with_too_many_attempts_after_repeated_failures", async () => {
    m.login.mockResolvedValue({ ok: false, error: "invalidCredentials" });
    for (let i = 0; i < 10; i++) await loginAction(null, fd({ identifier: "Brute", password: "x" }));
    m.login.mockClear();
    expect(await loginAction(null, fd({ identifier: "brute", password: "x" }))).toEqual({ ok: false, error: "tooManyAttempts" });
    expect(m.login).not.toHaveBeenCalled();
    m.login.mockResolvedValue({ ok: false, error: "tooManyAttempts" });
    expect(await loginAction(null, fd({ identifier: "other", password: "x" }))).toEqual({ ok: false, error: "tooManyAttempts" });
  });
  it("test_AS_032_lockout_is_per_ip_so_a_known_username_is_not_locked_for_other_ips", async () => {
    m.login.mockResolvedValue({ ok: false, error: "invalidCredentials" });
    for (let i = 0; i < 10; i++) await loginAction(null, fd({ identifier: "zrtva", password: "x" }));
    expect(await loginAction(null, fd({ identifier: "zrtva", password: "x" }))).toEqual({ ok: false, error: "tooManyAttempts" });
    store.ip = "2.2.2.2";
    m.login.mockResolvedValue({ ok: true, data: { next: "/panel" } });
    await expect(loginAction(null, fd({ identifier: "zrtva", password: "dobra" }))).rejects.toThrow("NEXT_REDIRECT");
  });
  it("test_AS_032_successful_login_clears_the_counter", async () => {
    m.login.mockResolvedValue({ ok: false, error: "invalidCredentials" });
    for (let i = 0; i < 9; i++) await loginAction(null, fd({ identifier: "mika", password: "x" }));
    m.login.mockResolvedValue({ ok: true, data: { next: "/panel" } });
    await expect(loginAction(null, fd({ identifier: "mika", password: "ok" }))).rejects.toThrow("NEXT_REDIRECT");
    m.login.mockResolvedValue({ ok: false, error: "invalidCredentials" });
    for (let i = 0; i < 9; i++) expect(await loginAction(null, fd({ identifier: "mika", password: "x" }))).toEqual({ ok: false, error: "invalidCredentials" });
  });
  it("test_AS_032_throttle_store_outage_fails_open_and_is_reported", async () => {
    store.fail = true;
    m.login.mockResolvedValue({ ok: false, error: "invalidCredentials" });
    expect(await loginAction(null, fd({ identifier: "x", password: "y" }))).toEqual({ ok: false, error: "invalidCredentials" });
    expect(m.capture).toHaveBeenCalled();
  });
});
