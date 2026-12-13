// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  getUser: vi.fn(),
  signIn: vi.fn(),
  update: vi.fn(),
  capture: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: m.getUser, signInWithPassword: m.signIn, updateUser: m.update } }),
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
