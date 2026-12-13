// @vitest-environment node
import { describe, expect, it } from "vitest";
import { afterLoginPath, areaOfPath, guardRedirect, homeFor } from "@/lib/auth/roles";
import type { VenueAccess } from "@/lib/auth/venue-access";

const sa: VenueAccess = { kind: "superadmin" };
const owner: VenueAccess = { kind: "allowed", role: "owner", venueId: "v" };
const staff: VenueAccess = { kind: "allowed", role: "staff", venueId: "v" };
const pend: VenueAccess = { kind: "pending", role: "owner", venueId: "v" };
const anon: VenueAccess = { kind: "anonymous" };

describe("uloge: početne stranice i zaštita", () => {
  it("test_AS_034_home_by_role", () => {
    expect(homeFor(sa)).toBe("/admin");
    expect(homeFor(owner)).toBe("/panel");
    expect(homeFor(staff)).toBe("/osoblje");
    expect(homeFor(pend)).toBe("/na-cekanju");
    expect(homeFor({ kind: "rejected", role: "owner", venueId: "v" })).toBe("/na-cekanju");
    expect(homeFor({ kind: "no-profile" })).toBe("/prijava");
  });
  it("test_AS_034_after_login_ignores_next_from_other_area_and_default", () => {
    expect(afterLoginPath(sa, "/panel")).toBe("/admin");
    expect(afterLoginPath(owner, "/panel")).toBe("/panel");
    expect(afterLoginPath(staff, "/panel")).toBe("/osoblje");
    expect(afterLoginPath(staff, "/osoblje/narudzbe?x=1")).toBe("/osoblje/narudzbe?x=1");
    expect(afterLoginPath(owner, "/osoblje")).toBe("/panel");
    expect(afterLoginPath(owner, "/panel/stolovi")).toBe("/panel/stolovi");
    expect(afterLoginPath(owner, "/panelx")).toBe("/panel");
    expect(afterLoginPath(owner, undefined)).toBe("/panel");
    expect(afterLoginPath(owner, "/nesto-drugo")).toBe("/panel");
    expect(afterLoginPath(pend, "/panel")).toBe("/na-cekanju");
  });
  it("test_AS_036_anonymous_is_sent_to_login_from_every_area", () => {
    for (const a of ["admin", "panel", "osoblje"] as const) expect(guardRedirect(anon, a)).toBe("/prijava");
  });
  it("test_AS_037_owner_and_staff_cannot_enter_admin", () => {
    expect(guardRedirect(owner, "admin")).toBe("/panel");
    expect(guardRedirect(staff, "admin")).toBe("/osoblje");
    expect(guardRedirect(sa, "admin")).toBeNull();
  });
  it("test_AS_038_staff_cannot_enter_owner_panel_and_others_cannot_enter_osoblje", () => {
    expect(guardRedirect(staff, "panel")).toBe("/osoblje");
    expect(guardRedirect(owner, "panel")).toBeNull();
    expect(guardRedirect(owner, "osoblje")).toBe("/panel");
    expect(guardRedirect(sa, "panel")).toBe("/admin");
    expect(guardRedirect(pend, "panel")).toBe("/na-cekanju");
  });
  it("test_AS_038_area_of_path", () => {
    expect(areaOfPath("/panel/")).toBe("panel");
    expect(areaOfPath("/admin#x")).toBe("admin");
    expect(areaOfPath("/")).toBeNull();
  });
});
