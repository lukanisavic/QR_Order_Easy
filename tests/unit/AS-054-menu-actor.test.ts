import { describe, expect, it } from "vitest";
import { adminMenuPath, resolveMenuActor } from "@/lib/admin/menu-actor";

const ID = "11111111-1111-4111-8111-111111111111";
describe("AS-054 admin menu actor", () => {
  it("test_AS_054_superadmin_with_valid_venue_id_is_actor_for_that_venue", () => {
    expect(resolveMenuActor(true, ID)).toEqual({ venueId: ID });
  });
  it("test_AS_054_non_superadmin_is_never_actor", () => {
    expect(resolveMenuActor(false, ID)).toBeNull();
  });
  it("test_AS_054_invalid_venue_id_is_rejected", () => {
    for (const bad of ["", "x", "v1", undefined, null, 5, `${ID}; drop`]) expect(resolveMenuActor(true, bad)).toBeNull();
  });
  it("test_AS_054_path_points_to_the_venue_menu_page", () => {
    expect(adminMenuPath(ID)).toBe(`/admin/lokali/${ID}/meni`);
  });
});
