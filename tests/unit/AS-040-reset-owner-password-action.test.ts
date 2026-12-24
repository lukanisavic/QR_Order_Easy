import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "superadmin" } as { kind: string },
  update: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
  sentry: vi.fn(),
  adminCreated: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureException: m.sentry, captureMessage: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    m.adminCreated();
    return {
      from: m.from,
      rpc: m.rpc,
      auth: { admin: { updateUserById: m.update } },
    };
  },
}));

import { resetOwnerPasswordAction } from "@/app/admin/lokali/[id]/lozinka/actions";

const V = "11111111-1111-4111-8111-111111111111";
const input = { venueId: V, newPassword: "NovaLozinka-1", confirmPassword: "NovaLozinka-1" };
const chain = (data: unknown, error: unknown = null) => {
  const c: Record<string, unknown> = {};
  for (const k of ["select", "eq", "limit"]) c[k] = () => c;
  c.maybeSingle = async () => ({ data, error });
  return c;
};

beforeEach(() => {
  vi.clearAllMocks();
  m.access = { kind: "superadmin" };
  m.from.mockReturnValue(chain({ id: "owner-1" }));
  m.update.mockResolvedValue({ error: null });
  m.rpc.mockResolvedValue({ error: null });
});

describe("resetOwnerPasswordAction", () => {
  it("test_AS_040_action_updates_owner_auth_user_and_revalidates", async () => {
    expect(await resetOwnerPasswordAction(input)).toEqual({ ok: true });
    expect(m.from).toHaveBeenCalledWith("profiles");
    expect(m.update).toHaveBeenCalledWith("owner-1", { password: "NovaLozinka-1" });
    expect(m.rpc).toHaveBeenCalledWith("revoke_user_sessions", { p_user_id: "owner-1" });
    expect(m.revalidate).toHaveBeenCalledWith("/admin/lokali");
  });
  it.each(["owner", "staff", "anonymous"])("test_AS_040_failure_%s_forbidden_admin_client_unused", async (kind) => {
    m.access = { kind };
    expect(await resetOwnerPasswordAction(input)).toEqual({ ok: false, error: "forbidden" });
    expect(m.adminCreated).not.toHaveBeenCalled();
    expect(m.update).not.toHaveBeenCalled();
  });
  it("test_AS_040_failure_password_changed_but_revoke_failed_has_own_error_and_sentry", async () => {
    m.rpc.mockResolvedValue({ error: new Error("rpc") });
    expect(await resetOwnerPasswordAction(input)).toEqual({ ok: false, error: "sessionsNotRevoked" });
    expect(m.update).toHaveBeenCalledTimes(1);
    expect(m.sentry).toHaveBeenCalled();
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_040_failure_unexpected_error_goes_to_sentry", async () => {
    m.update.mockRejectedValue(new Error("net"));
    expect(await resetOwnerPasswordAction(input)).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalled();
    expect(m.revalidate).not.toHaveBeenCalled();
  });
});
