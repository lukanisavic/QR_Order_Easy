import type { Database } from "@/lib/supabase/database.types";

type VenueStatus = Database["public"]["Enums"]["venue_status"];
type UserRole = Database["public"]["Enums"]["user_role"];

export type VenueAccess =
  | { kind: "anonymous" }
  | { kind: "no-profile" }
  | { kind: "superadmin" }
  | { kind: "pending" | "rejected" | "disabled" | "allowed"; role: UserRole; venueId: string };

export const PENDING_PATH = "/na-cekanju";
export const PANEL_PATH = "/panel";
export const DISABLED_PATH = "/iskljucen";

/** Čista funkcija: iz profila i statusa lokala odlučuje šta korisnik smije. */
export function resolveVenueAccess(
  profile: { role: UserRole; venue_id: string | null } | null | undefined,
  venueStatus: VenueStatus | null | undefined,
): VenueAccess {
  if (!profile) return { kind: "no-profile" };
  if (profile.role === "superadmin") return { kind: "superadmin" };
  if (!profile.venue_id || !venueStatus) return { kind: "no-profile" };
  const base = { role: profile.role, venueId: profile.venue_id };
  switch (venueStatus) {
    case "pending":
      return { kind: "pending", ...base };
    case "rejected":
      return { kind: "rejected", ...base };
    case "disabled":
      return { kind: "disabled", ...base };
    default:
      return { kind: "allowed", ...base };
  }
}

/** Gdje poslati korisnika koji traži panel; null znači da smije unutra. */
export function panelRedirectFor(access: VenueAccess): string | null {
  switch (access.kind) {
    case "anonymous":
      return "/prijava";
    case "superadmin":
    case "allowed":
      return null;
    case "disabled":
      return DISABLED_PATH;
    default:
      return PENDING_PATH;
  }
}
