import { describe, expect, it } from "vitest";
import { panelRedirectFor, resolveVenueAccess } from "@/lib/auth/venue-access";

const owner = { role: "owner" as const, venue_id: "v1" };

describe("F014 provjera statusa lokala", () => {
  it("test_AS_029_pending_owner_resolves_to_pending_and_is_redirected_away_from_panel", () => {
    const a = resolveVenueAccess(owner, "pending");
    expect(a.kind).toBe("pending");
    expect(panelRedirectFor(a)).toBe("/na-cekanju");
  });
  it("test_AS_045_rejected_owner_is_redirected_away_from_panel", () => {
    const a = resolveVenueAccess(owner, "rejected");
    expect(a.kind).toBe("rejected");
    expect(panelRedirectFor(a)).toBe("/na-cekanju");
  });
  it("test_AS_029_disabled_owner_cannot_enter_panel", () => {
    expect(panelRedirectFor(resolveVenueAccess(owner, "disabled"))).toBe("/na-cekanju");
  });
  it("test_AS_029_staff_of_pending_venue_cannot_enter_panel", () => {
    const a = resolveVenueAccess({ role: "staff", venue_id: "v1" }, "pending");
    expect(panelRedirectFor(a)).toBe("/na-cekanju");
  });
  it("test_AS_029_approved_owner_and_superadmin_may_enter", () => {
    expect(panelRedirectFor(resolveVenueAccess(owner, "trial"))).toBeNull();
    expect(panelRedirectFor(resolveVenueAccess(owner, "active"))).toBeNull();
    expect(panelRedirectFor(resolveVenueAccess({ role: "superadmin", venue_id: null }, null))).toBeNull();
  });
  it("test_AS_029_anonymous_goes_to_login_and_missing_profile_or_venue_is_not_allowed", () => {
    expect(panelRedirectFor({ kind: "anonymous" })).toBe("/prijava");
    expect(resolveVenueAccess(null, null).kind).toBe("no-profile");
    expect(resolveVenueAccess({ role: "owner", venue_id: null }, null).kind).toBe("no-profile");
    expect(panelRedirectFor(resolveVenueAccess(null, null))).toBe("/na-cekanju");
  });
});
