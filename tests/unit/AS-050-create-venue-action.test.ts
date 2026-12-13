import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: { kind: "superadmin" } as { kind: string }, reg: vi.fn(), revalidate: vi.fn(), sentry: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({}) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/auth/register-owner", () => ({ registerOwner: m.reg }));

import { createVenueAction } from "@/app/admin/lokali/novi/actions";

const fd = () => {
  const f = new FormData();
  f.set("username", "vlasnik.1"); f.set("email", "a@b.me"); f.set("password", "Lozinka-123"); f.set("venueName", "Kafe");
  return f;
};
beforeEach(() => { vi.clearAllMocks(); m.access = { kind: "superadmin" }; });

describe("createVenueAction", () => {
  it("test_AS_050_superadmin_creates_and_revalidates", async () => {
    m.reg.mockResolvedValue({ ok: true, data: { userId: "u", venueId: "v" } });
    expect((await createVenueAction(null, fd())).ok).toBe(true);
    expect(m.reg.mock.calls[0][2]).toEqual({ approvedTrialEndsAt: expect.any(String) });
    expect(m.revalidate).toHaveBeenCalledWith("/admin");
  });
  it("test_AS_050_failure_owner_forbidden_no_account_created", async () => {
    m.access = { kind: "owner" };
    expect(await createVenueAction(null, fd())).toEqual({ ok: false, error: "forbidden" });
    expect(m.reg).not.toHaveBeenCalled();
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_050_failure_unexpected_error_goes_to_sentry", async () => {
    m.reg.mockRejectedValue(new Error("net"));
    expect(await createVenueAction(null, fd())).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalled();
  });
});
