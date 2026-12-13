// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  registerOwner: vi.fn(),
  signIn: vi.fn(),
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
  capture: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));
vi.mock("next/navigation", () => ({ redirect: m.redirect }));
vi.mock("@/lib/auth/register-owner", () => ({ registerOwner: m.registerOwner }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signInWithPassword: m.signIn } }) }));

import { registerOwnerAction } from "@/app/(auth)/registracija/actions";

function fd(o: Record<string, string>) {
  const f = new FormData();
  Object.entries(o).forEach(([k, v]) => f.set(k, v));
  return f;
}
const input = { username: "pera", email: "Pera@x.com", password: "12345678", venueName: "Kafe" };

describe("registracija: server action", () => {
  beforeEach(() => vi.clearAllMocks());
  it("test_AS_028_success_signs_in_and_redirects_to_na_cekanju", async () => {
    m.registerOwner.mockResolvedValue({ ok: true, data: { userId: "u", venueId: "v" } });
    m.signIn.mockResolvedValue({ error: null });
    await expect(registerOwnerAction(null, fd(input))).rejects.toThrow("NEXT_REDIRECT");
    expect(m.signIn).toHaveBeenCalledWith({ email: "pera@x.com", password: "12345678" });
    expect(m.redirect).toHaveBeenCalledWith("/na-cekanju");
  });
  it("test_AS_025_error_result_is_returned_without_sign_in_or_redirect", async () => {
    m.registerOwner.mockResolvedValue({ ok: false, error: "usernameTaken", field: "username" });
    expect(await registerOwnerAction(null, fd(input))).toEqual({ ok: false, error: "usernameTaken", field: "username" });
    expect(m.signIn).not.toHaveBeenCalled();
    expect(m.redirect).not.toHaveBeenCalled();
  });
  it("test_AS_024_missing_fields_become_empty_strings_and_unexpected_errors_go_to_sentry", async () => {
    m.registerOwner.mockRejectedValue(new Error("mreža"));
    expect(await registerOwnerAction(null, new FormData())).toEqual({ ok: false, error: "generic" });
    expect(m.registerOwner).toHaveBeenCalledWith({}, { username: "", email: "", password: "", venueName: "" });
    expect(m.capture).toHaveBeenCalled();
  });
  it("test_AS_028_sign_in_failure_after_registration_redirects_to_prijava_with_notice", async () => {
    m.registerOwner.mockResolvedValue({ ok: true, data: { userId: "u", venueId: "v" } });
    m.signIn.mockResolvedValue({ error: new Error("x") });
    await expect(registerOwnerAction(null, fd(input))).rejects.toThrow("NEXT_REDIRECT");
    expect(m.redirect).toHaveBeenCalledWith("/prijava?registered=1");
    expect(m.capture).toHaveBeenCalled();
  });
  it("test_AS_028_sign_in_throwing_after_registration_also_redirects_to_prijava", async () => {
    m.registerOwner.mockResolvedValue({ ok: true, data: { userId: "u", venueId: "v" } });
    m.signIn.mockRejectedValue(new Error("mreža"));
    await expect(registerOwnerAction(null, fd(input))).rejects.toThrow("NEXT_REDIRECT");
    expect(m.redirect).toHaveBeenCalledWith("/prijava?registered=1");
  });
});
