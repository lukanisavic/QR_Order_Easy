// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  login: vi.fn(),
  signIn: vi.fn(),
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  capture: vi.fn(),
}));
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
  beforeEach(() => vi.clearAllMocks());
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
});
