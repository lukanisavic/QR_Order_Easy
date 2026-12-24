import { DISABLED_PATH, PENDING_PATH, REJECTED_PATH, type VenueAccess } from "./venue-access";

export type Area = "admin" | "panel" | "osoblje";

export const AREA_PATH: Record<Area, string> = { admin: "/admin", panel: "/panel", osoblje: "/osoblje" };

/** Čista funkcija: koje područje pripada ulozi (ili null ako korisnik nije prijavljen/bez profila). */
export function homeFor(access: VenueAccess): string {
  switch (access.kind) {
    case "anonymous":
    case "no-profile":
      return "/prijava";
    case "superadmin":
      return AREA_PATH.admin;
    case "allowed":
      if (access.role === "owner") return AREA_PATH.panel;
      if (access.role === "staff") return AREA_PATH.osoblje;
      return "/prijava"; // nepoznata uloga: fail closed
    case "disabled":
      return DISABLED_PATH;
    case "rejected":
      // odbijeni vlasnik ima svoju stranicu; osoblje tog lokala vidi poruku "obratite se vlasniku"
      return access.role === "owner" ? REJECTED_PATH : PENDING_PATH;
    default:
      return PENDING_PATH;
  }
}

/** Putanja pripada području ako je tačno ta ruta ili njena podruta. */
export function areaOfPath(path: string): Area | null {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  for (const a of Object.keys(AREA_PATH) as Area[]) {
    if (clean === AREA_PATH[a] || clean.startsWith(`${AREA_PATH[a]}/`)) return a;
  }
  return null;
}

/** Odluka guarda: null = smije unutra, inače putanja kamo ga treba poslati. */
export function guardRedirect(access: VenueAccess, area: Area): string | null {
  const home = homeFor(access);
  return home === AREA_PATH[area] ? null : home;
}

/** Nakon prijave: `next` se poštuje samo ako je u području dozvoljenom za ulogu; inače početna uloge. */
export function afterLoginPath(access: VenueAccess, next: string | null | undefined): string {
  const home = homeFor(access);
  if (!next) return home;
  const area = areaOfPath(next);
  if (area && AREA_PATH[area] === home) return next;
  return home;
}
