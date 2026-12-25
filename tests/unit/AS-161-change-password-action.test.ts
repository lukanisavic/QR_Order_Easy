// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  getUser: vi.fn(),
  signIn: vi.fn(),
  update: vi.fn(),
  signOut: vi.fn(),
  capture: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: m.getUser, signInWithPassword: m.signIn, updateUser: m.update, signOut: m.signOut } }),
}));

import { changePasswordAction } from "@/app/nalog/actions";

function fd(o: Record<string, string>) {
  const f = new FormData();
  Object.entries(o).forEach(([k, v]) => f.set(k, v));
  return f;
}
const good = { currentPassword: "staraLozinka1", newPassword: "novaLozinka22", confirmPassword: "novaLozinka22" };

describe("nalog: server action promjene lozinke", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.access.mockResolvedValue({ kind: "allowed", role: "owner", venueId: "v" });
    m.getUser.mockResolvedValue({ data: { user: { id: "u", email: "a@b.test" } } });
    m.signIn.mockResolvedValue({ error: null });
    m.update.mockResolvedValue({ error: null });
    m.signOut.mockResolvedValue({ error: null });
  });
  it.each([
    ["owner", { kind: "allowed", role: "owner", venueId: "v" }],
    ["staff", { kind: "allowed", role: "staff", venueId: "v" }],
    ["superadmin", { kind: "superadmin" }],
  ])("test_AS_161_%s_can_change_password", async (_n, access) => {
    m.access.mockResolvedValue(access);
    expect(await changePasswordAction(null, fd(good))).toEqual({ ok: true });
    expect(m.update).toHaveBeenCalledWith({ password: "novaLozinka22" });
  });
  it.each([
    ["anonymous", { kind: "anonymous" }],
    ["no-profile", { kind: "no-profile" }],
    ["pending", { kind: "pending", role: "owner", venueId: "v" }],
    ["disabled", { kind: "disabled", role: "owner", venueId: "v" }],
    ["rejected", { kind: "rejected", role: "owner", venueId: "v" }],
  ])("test_AS_161_action_rechecks_session_server_side_and_forbids_%s", async (_n, access) => {
    m.access.mockResolvedValue(access);
    expect(await changePasswordAction(null, fd(good))).toEqual({ ok: false, error: "forbidden" });
    expect(m.signIn).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });
  it("test_AS_161_other_sessions_are_revoked_after_change_and_never_on_failure", async () => {
    expect(await changePasswordAction(null, fd(good))).toEqual({ ok: true });
    expect(m.signOut).toHaveBeenCalledWith({ scope: "others" });
    expect(m.update.mock.invocationCallOrder[0]).toBeLessThan(m.signOut.mock.invocationCallOrder[0]);
    m.signOut.mockClear();
    m.signIn.mockResolvedValue({ error: { status: 400 } });
    await changePasswordAction(null, fd(good));
    expect(m.signOut).not.toHaveBeenCalled();
  });
  it("test_AS_161_failed_session_revocation_is_reported_to_sentry_without_calling_the_change_failed", async () => {
    m.signOut.mockResolvedValue({ error: { name: "AuthApiError", status: 503, message: "a@b.test novaLozinka22" } });
    expect(await changePasswordAction(null, fd(good))).toEqual({ ok: true, sessionsKept: true });
    expect(m.capture).toHaveBeenCalledTimes(1);
    const [error, context] = m.capture.mock.calls[0];
    expect((error as Error).message).toBe("password changed but other sessions were not revoked");
    expect(JSON.stringify([(error as Error).message, context])).not.toMatch(/novaLozinka22|staraLozinka1|a@b\.test/);
  });
  it("test_AS_161_current_password_is_verified_against_session_email_not_form_input", async () => {
    const f = fd({ ...good, email: "napadac@evil.test" });
    await changePasswordAction(null, f);
    expect(m.signIn).toHaveBeenCalledWith({ email: "a@b.test", password: "staraLozinka1" });
  });
  it("test_AS_161_wrong_current_password_returns_field_error_without_update", async () => {
    m.signIn.mockResolvedValue({ error: { status: 400 } });
    expect(await changePasswordAction(null, fd(good))).toEqual({ ok: false, error: "wrongCurrent", field: "currentPassword" });
    expect(m.update).not.toHaveBeenCalled();
  });
  it("test_AS_161_network_exception_goes_to_sentry_and_returns_generic_without_leaking_passwords", async () => {
    m.signIn.mockRejectedValue(new Error("network"));
    expect(await changePasswordAction(null, fd(good))).toEqual({ ok: false, error: "generic" });
    expect(m.capture).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(m.capture.mock.calls)).not.toContain("novaLozinka22");
  });
  it("test_AS_161_missing_form_fields_are_rejected_before_auth", async () => {
    expect(await changePasswordAction(null, new FormData())).toMatchObject({ ok: false, error: "currentRequired" });
    expect(m.update).not.toHaveBeenCalled();
  });
});
