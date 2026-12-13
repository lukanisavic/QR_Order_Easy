import { describe, expect, it } from "vitest";
import { afterLoginPath } from "@/lib/auth/roles";
import { resolveVenueAccess } from "@/lib/auth/venue-access";

const owner = { role: "owner", venue_id: "v" } as const;
const staff = { role: "staff", venue_id: "v" } as const;

describe("afterLoginPath za blokirane korisnike (FU-4)", () => {
  it("test_AS_039_disabled_owner_and_staff_never_follow_next_into_panel", () => {
    for (const p of [owner, staff]) {
      const a = resolveVenueAccess(p, "disabled");
      for (const next of ["/panel", "/panel/proizvodi", "/osoblje", "/osoblje/narudzbe"]) {
        expect(afterLoginPath(a, next)).toBe("/iskljucen");
      }
      expect(afterLoginPath(a, null)).toBe("/iskljucen");
    }
  });
  it("test_AS_029_pending_owner_and_staff_never_follow_next_into_panel", () => {
    for (const p of [owner, staff]) {
      const a = resolveVenueAccess(p, "pending");
      for (const next of ["/panel", "/panel/proizvodi", "/osoblje"]) {
        expect(afterLoginPath(a, next)).toBe("/na-cekanju");
      }
    }
  });
  it("test_AS_045_rejected_owner_never_follows_next_into_panel", () => {
    const a = resolveVenueAccess(owner, "rejected");
    expect(afterLoginPath(a, "/panel/proizvodi")).toBe("/na-cekanju");
    expect(afterLoginPath(a, undefined)).toBe("/na-cekanju");
  });
});
