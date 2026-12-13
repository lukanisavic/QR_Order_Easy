import { describe, expect, it } from "vitest";
import { guardRedirect, homeFor } from "@/lib/auth/roles";
import { resolveVenueAccess } from "@/lib/auth/venue-access";

const owner = { role: "owner" as const, venue_id: "v1" };
const panel = (a: Parameters<typeof guardRedirect>[0]) => guardRedirect(a, "panel");

describe("F014 provjera statusa lokala", () => {
  it("test_AS_029_pending_owner_resolves_to_pending_and_is_redirected_away_from_panel", () => {
    const a = resolveVenueAccess(owner, "pending");
    expect(a.kind).toBe("pending");
    expect(panel(a)).toBe("/na-cekanju");
  });
  it("test_AS_045_rejected_owner_is_redirected_away_from_panel", () => {
    const a = resolveVenueAccess(owner, "rejected");
    expect(a.kind).toBe("rejected");
    expect(panel(a)).toBe("/na-cekanju");
  });
  it("test_AS_029_disabled_owner_cannot_enter_panel", () => {
    expect(panel(resolveVenueAccess(owner, "disabled"))).toBe("/iskljucen");
  });
  it("test_AS_029_staff_of_pending_venue_cannot_enter_panel", () => {
    const a = resolveVenueAccess({ role: "staff", venue_id: "v1" }, "pending");
    expect(panel(a)).toBe("/na-cekanju");
  });
  it("test_AS_029_approved_owner_may_enter_panel_and_superadmin_only_admin", () => {
    expect(panel(resolveVenueAccess(owner, "trial"))).toBeNull();
    expect(panel(resolveVenueAccess(owner, "active"))).toBeNull();
    expect(guardRedirect(resolveVenueAccess({ role: "superadmin", venue_id: null }, null), "admin")).toBeNull();
  });
  it("test_AS_029_anonymous_goes_to_login_and_missing_profile_or_venue_is_not_allowed", () => {
    expect(panel({ kind: "anonymous" })).toBe("/prijava");
    expect(resolveVenueAccess(null, null).kind).toBe("no-profile");
    expect(resolveVenueAccess({ role: "owner", venue_id: null }, null).kind).toBe("no-profile");
    expect(panel(resolveVenueAccess(null, null))).toBe("/prijava");
  });
  it("test_AS_029_unknown_venue_status_fails_closed", () => {
    const a = resolveVenueAccess(owner, "banned" as never);
    expect(a.kind).not.toBe("allowed");
    expect(panel(a)).not.toBeNull();
  });
  it("test_AS_029_unknown_role_in_allowed_venue_goes_to_login_not_panel", () => {
    const a = { kind: "allowed", role: "janitor", venueId: "v" } as never;
    expect(homeFor(a)).toBe("/prijava");
    expect(panel(a)).toBe("/prijava");
  });
  it("test_AS_029_owner_home_is_panel_and_staff_home_is_osoblje", () => {
    expect(homeFor(resolveVenueAccess(owner, "active"))).toBe("/panel");
    expect(homeFor(resolveVenueAccess({ role: "staff", venue_id: "v1" }, "trial"))).toBe("/osoblje");
  });
});
