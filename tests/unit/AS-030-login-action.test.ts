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
vi.mock("@/lib/auth/login", () => ({ login: m.login }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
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
  it("test_AS_032_action_blocks_with_too_many_attempts_after_repeated_failures_and_429_is_not_counted", async () => {
    m.login.mockResolvedValue({ ok: false, error: "invalidCredentials" });
    for (let i = 0; i < 10; i++) await loginAction(null, fd({ identifier: "Brute", password: "x" }));
    m.login.mockClear();
    expect(await loginAction(null, fd({ identifier: "brute", password: "x" }))).toEqual({ ok: false, error: "tooManyAttempts" });
    expect(m.login).not.toHaveBeenCalled();
    m.login.mockResolvedValue({ ok: false, error: "tooManyAttempts" });
    expect(await loginAction(null, fd({ identifier: "other", password: "x" }))).toEqual({ ok: false, error: "tooManyAttempts" });
  });
});
