import { describe, expect, it, vi } from "vitest";
import { createVenueByAdmin } from "@/lib/admin/create-venue";

const NOW = new Date("2027-01-01T00:00:00Z");
const ok = { ok: true as const, data: { userId: "u", venueId: "v" } };
const raw = { username: "vlasnik.1", email: "a@b.me", password: "Lozinka-123", venueName: "Kafe" };

describe("createVenueByAdmin", () => {
  it("test_AS_050_superadmin_creates_approved_venue_with_30_day_trial", async () => {
    const register = vi.fn().mockResolvedValue(ok);
    const r = await createVenueByAdmin({ isSuperadmin: async () => true, register, now: () => NOW }, raw);
    expect(r).toEqual(ok);
    expect(register).toHaveBeenCalledWith(raw, { approvedTrialEndsAt: "2027-01-31T22:59:59.999Z" });
  });
  it("test_AS_050_failure_non_superadmin_forbidden_nothing_created", async () => {
    const register = vi.fn();
    expect(await createVenueByAdmin({ isSuperadmin: async () => false, register, now: () => NOW }, raw)).toEqual({ ok: false, error: "forbidden" });
    expect(register).not.toHaveBeenCalled();
  });
  it("test_AS_050_failure_register_error_is_passed_through", async () => {
    const register = vi.fn().mockResolvedValue({ ok: false, error: "usernameTaken", field: "username" });
    expect(await createVenueByAdmin({ isSuperadmin: async () => true, register, now: () => NOW }, raw)).toEqual({ ok: false, error: "usernameTaken", field: "username" });
  });
});
