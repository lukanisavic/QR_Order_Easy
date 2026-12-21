// F064: Server Actions nove lozinke i uklanjanja — uloga, revalidacija, neočekivana greška.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: { kind: "allowed", role: "owner", venueId: "v1" } as Record<string, unknown>,
  revalidate: vi.fn(), sentry: vi.fn(), setPw: vi.fn(), rm: vi.fn(), throwAccess: false,
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@sentry/nextjs", () => ({ captureException: m.sentry }));
vi.mock("@/lib/auth/venue-access.server", () => ({ getVenueAccess: async () => { if (m.throwAccess) throw new Error("net"); return m.access; } }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ admin: true }) }));
vi.mock("@/lib/auth/staff", () => ({ createStaff: vi.fn(), setStaffPassword: m.setPw, removeStaff: m.rm }));
import { removeStaffAction, setStaffPasswordAction } from "@/app/panel/zaposleni/actions";

beforeEach(() => {
  m.access = { kind: "allowed", role: "owner", venueId: "v1" };
  m.throwAccess = false;
  for (const f of [m.revalidate, m.sentry, m.setPw, m.rm]) f.mockReset();
  m.setPw.mockResolvedValue({ ok: true });
  m.rm.mockResolvedValue({ ok: true });
});

describe("F064 akcije zaposlenih", () => {
  it("test_AS_146_owner_sets_password_with_own_venue_actor", async () => {
    expect(await setStaffPasswordAction("s1", "Nova-lozinka-1")).toEqual({ ok: true });
    expect(m.setPw).toHaveBeenCalledWith({ admin: true }, { venueId: "v1" }, "s1", "Nova-lozinka-1");
  });
  it("test_AS_147_owner_removes_and_page_is_revalidated", async () => {
    expect(await removeStaffAction("s1")).toEqual({ ok: true });
    expect(m.rm).toHaveBeenCalledWith({ admin: true }, { venueId: "v1" }, "s1");
    expect(m.revalidate).toHaveBeenCalledWith("/panel/zaposleni");
  });
  it("test_AS_147_staff_anonymous_blocked_get_no_actor", async () => {
    for (const a of [{ kind: "allowed", role: "staff", venueId: "v1" }, { kind: "anonymous" }, { kind: "blocked" }]) {
      m.access = a;
      await setStaffPasswordAction("s1", "x");
      await removeStaffAction("s1");
      expect(m.setPw.mock.calls.at(-1)![1]).toBeNull();
      expect(m.rm.mock.calls.at(-1)![1]).toBeNull();
    }
  });
  it("test_AS_147_failed_removal_is_not_revalidated", async () => {
    m.rm.mockResolvedValue({ ok: false, error: "notFound" });
    expect(await removeStaffAction("s1")).toEqual({ ok: false, error: "notFound" });
    expect(m.revalidate).not.toHaveBeenCalled();
  });
  it("test_AS_146_unexpected_failure_is_generic_and_reported", async () => {
    m.throwAccess = true;
    expect(await setStaffPasswordAction("s1", "x")).toEqual({ ok: false, error: "generic" });
    expect(await removeStaffAction("s1")).toEqual({ ok: false, error: "generic" });
    expect(m.sentry).toHaveBeenCalledTimes(2);
  });
});
