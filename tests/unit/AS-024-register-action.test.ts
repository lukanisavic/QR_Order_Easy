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
const store = vi.hoisted(() => ({ blocked: false, fail: false, records: [] as unknown[] }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: (n: string) => (n === "x-forwarded-for" ? "3.3.3.3, 4.4.4.4" : null) }) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: async (fn: string, a: unknown) => {
      if (store.fail) return { data: null, error: { message: "db down" } };
      if (fn === "auth_throttle_hit" && !store.blocked) store.records.push(a);
      return { data: fn === "auth_throttle_hit" ? store.blocked : null, error: null };
    },
  }),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ auth: { signInWithPassword: m.signIn } }) }));

import { registerOwnerAction } from "@/app/(auth)/registracija/actions";

function fd(o: Record<string, string>) {
  const f = new FormData();
  Object.entries(o).forEach(([k, v]) => f.set(k, v));
  return f;
}
const input = { username: "pera", email: "Pera@x.com", password: "12345678", venueName: "Kafe" };

describe("registracija: server action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.blocked = false;
    store.fail = false;
    store.records = [];
  });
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
  it("test_AS_024_missing_fields_are_rejected_by_validation_without_counting_an_attempt", async () => {
    const r = await registerOwnerAction(null, new FormData());
    expect(r.ok).toBe(false);
    expect(store.records).toHaveLength(0);
    expect(m.registerOwner).not.toHaveBeenCalled();
  });
  it("test_AS_024_unexpected_errors_go_to_sentry_and_return_generic", async () => {
    m.registerOwner.mockRejectedValue(new Error("mreža"));
    expect(await registerOwnerAction(null, fd(input))).toEqual({ ok: false, error: "generic" });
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
  it("test_AS_024_throttled_registration_is_rejected_before_any_account_is_created", async () => {
    store.blocked = true;
    expect(await registerOwnerAction(null, fd(input))).toEqual({ ok: false, error: "tooManyAttempts" });
    expect(m.registerOwner).not.toHaveBeenCalled();
    expect(store.records).toHaveLength(0);
  });
  it("test_AS_024_each_attempt_is_recorded_with_normalised_email_and_first_forwarded_ip", async () => {
    m.registerOwner.mockResolvedValue({ ok: false, error: "emailTaken", field: "email" });
    await registerOwnerAction(null, fd(input));
    expect(store.records).toEqual([expect.objectContaining({ p_scope: "register", p_key: "pera@x.com", p_ip: "3.3.3.3" })]);
  });
  it("test_AS_024_throttle_store_outage_fails_closed_without_creating_an_account", async () => {
    store.fail = true;
    expect(await registerOwnerAction(null, fd(input))).toEqual({ ok: false, error: "generic" });
    expect(m.registerOwner).not.toHaveBeenCalled();
    expect(m.capture).toHaveBeenCalled();
  });
});
