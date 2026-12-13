// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn(), update: vi.fn(), reval: vi.fn(), capture: vi.fn(), message: vi.fn(), eqs: [] as unknown[][], result: {} as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture, captureMessage: m.message }));
vi.mock("next/cache", () => ({ revalidatePath: m.reval }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      update: (patch: unknown) => {
        m.update(patch);
        const chain = {
          eq: (...a: unknown[]) => (m.eqs.push(a), chain),
          select: async () => m.result,
        };
        return chain;
      },
    }),
  }),
}));
m.result = { data: [{ id: "x" }], error: null };

import { decideVenueAction } from "@/app/admin/lokali/[id]/actions";
const ID = "6f1c1b0e-8a4f-4c2e-9d57-0a1b2c3d4e5f";

describe("decideVenueAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.eqs.length = 0;
    m.access.mockResolvedValue({ kind: "superadmin" });
    m.result = { data: [{ id: "x" }], error: null };
  });
  it("test_AS_043_superadmin_approve_updates_only_pending_row_and_revalidates", async () => {
    expect(await decideVenueAction(ID, "approve")).toEqual({ ok: true, decision: "approve" });
    expect(m.eqs).toEqual([["id", ID], ["status", "pending"]]);
    expect(m.update.mock.calls[0][0]).toMatchObject({ status: "trial" });
    expect(m.reval).toHaveBeenCalledWith("/admin");
  });
  it("test_AS_045_superadmin_reject", async () => {
    expect(await decideVenueAction(ID, "reject")).toEqual({ ok: true, decision: "reject" });
    expect(m.update).toHaveBeenCalledWith({ status: "rejected" });
  });
  it.each([
    ["owner", { kind: "allowed", role: "owner", venueId: "v" }],
    ["staff", { kind: "allowed", role: "staff", venueId: "v" }],
    ["anonymous", { kind: "anonymous" }],
    ["pending owner", { kind: "pending", role: "owner", venueId: "v" }],
  ])("test_AS_045_failure_%s_forbidden_no_write_no_revalidate", async (_n, access) => {
    m.access.mockResolvedValue(access);
    expect(await decideVenueAction(ID, "approve")).toEqual({ ok: false, error: "forbidden" });
    expect(m.update).not.toHaveBeenCalled();
    expect(m.reval).not.toHaveBeenCalled();
  });
  it("test_AS_043_failure_db_error_generic_reported", async () => {
    m.result = { data: null, error: { message: "boom" } };
    expect(await decideVenueAction(ID, "approve")).toEqual({ ok: false, error: "generic" });
    expect(m.message).toHaveBeenCalled();
    expect(m.reval).not.toHaveBeenCalled();
  });
  it("test_AS_043_failure_thrown_exception_generic_reported", async () => {
    m.access.mockRejectedValue(new Error("down"));
    expect(await decideVenueAction(ID, "approve")).toEqual({ ok: false, error: "generic" });
    expect(m.capture).toHaveBeenCalled();
  });
});
