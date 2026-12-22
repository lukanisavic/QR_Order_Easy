import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: { kind: "superadmin" } as { kind: string }, rows: [{ id: "x" }] as unknown, err: null as unknown, revalidate: vi.fn(), sentry: vi.fn(), updated: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: m.sentry, captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => m.access }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { status: "trial", paid_until: null }, error: null }) }) }),
      update: (patch: unknown) => {
        m.updated(patch);
        return { eq: () => ({ in: () => ({ select: async () => ({ data: m.rows, error: m.err }) }) }) };
      },
    }),
  }),
}));

import { changeVenuePlanAction } from "@/app/admin/lokali/[id]/actions";

const FAR_PAID = `${new Date().getUTCFullYear() + 5}-06-30`; // F177: gornja granica "plaćeno do" je 10 godina

const ID = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  vi.clearAllMocks();
  m.access = { kind: "superadmin" };
  m.rows = [{ id: "x" }];
  m.err = null;
});

describe("changeVenuePlanAction", () => {
  it("test_AS_049_superadmin_marks_paid_and_revalidates", async () => {
    expect(await changeVenuePlanAction({ venueId: ID, change: "markPaid", paidUntil: FAR_PAID })).toEqual({ ok: true, change: "markPaid" });
    expect(m.updated).toHaveBeenCalledWith({ status: "active", paid_until: FAR_PAID });
    expect(m.revalidate).toHaveBeenCalledWith("/admin");
  });
  it("test_AS_046_failure_owner_is_forbidden_and_nothing_updated", async () => {
    m.access = { kind: "owner" };
    expect(await changeVenuePlanAction({ venueId: ID, change: "disable" })).toEqual({ ok: false, error: "forbidden" });
    expect(m.updated).not.toHaveBeenCalled();
  });
  it("test_AS_046_failure_db_error_reported_to_sentry", async () => {
    m.err = new Error("db");
    expect(await changeVenuePlanAction({ venueId: ID, change: "disable" })).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalled();
  });
});
