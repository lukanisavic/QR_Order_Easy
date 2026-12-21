// F063: Server Action — pristup po ulozi i revalidacija.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  revalidate: vi.fn(),
  sentry: vi.fn(),
  createStaff: vi.fn(),
  throwAccess: false,
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({
  getVenueAccess: async () => {
    if (m.throwAccess) throw new Error("net");
    return m.access;
  },
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ admin: true }) }));
vi.mock("@/lib/auth/staff", () => ({ createStaff: m.createStaff }));
import { createStaffAction } from "@/app/panel/zaposleni/actions";

const fd = (u: string, p: string) => {
  const f = new FormData();
  f.set("username", u);
  f.set("password", p);
  return f;
};
beforeEach(() => {
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  m.throwAccess = false;
  m.revalidate.mockClear();
  m.sentry.mockClear();
  m.createStaff.mockReset();
  m.createStaff.mockResolvedValue({ ok: true, data: { userId: "u" } });
});

describe("F063 createStaffAction", () => {
  it("test_AS_143_owner_creates_in_own_venue_and_page_is_revalidated", async () => {
    expect(await createStaffAction(null, fd("konobar", "Lozinka-123"))).toEqual({ ok: true, data: { userId: "u" } });
    expect(m.createStaff).toHaveBeenCalledWith({ admin: true }, { venueId: "v1" }, { username: "konobar", password: "Lozinka-123" });
    expect(m.revalidate).toHaveBeenCalledWith("/panel/zaposleni");
  });
  it("test_AS_143_staff_and_anonymous_get_no_actor", async () => {
    for (const a of [{ kind: "allowed", role: "staff", venueId: "v1" }, { kind: "anonymous" }, { kind: "blocked" }]) {
      m.access = a;
      await createStaffAction(null, fd("a", "b"));
      expect(m.createStaff.mock.calls.at(-1)![1]).toBeNull();
    }
  });
  it("test_AS_144_error_result_is_returned_without_revalidation", async () => {
    m.createStaff.mockResolvedValue({ ok: false, error: "usernameTaken", field: "username" });
    expect(await createStaffAction(null, fd("a", "b"))).toEqual({ ok: false, error: "usernameTaken", field: "username" });
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_143_unexpected_failure_is_generic_and_reported", async () => {
    m.throwAccess = true;
    expect(await createStaffAction(null, fd("a", "b"))).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalled();
  });
});
