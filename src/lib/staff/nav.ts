export type StaffNavKey = "active" | "tables" | "history" | "products";

/** Putanje tabova za zadati početak: „/osoblje“ za osoblje, „/panel/porudzbine“ za vlasnika (isti ekrani, F062). */
export function staffNav(base: string): ReadonlyArray<{ key: StaffNavKey; href: string }> {
  return [
    { key: "active", href: base },
    { key: "tables", href: `${base}/stolovi` },
    { key: "history", href: `${base}/istorija` },
    { key: "products", href: `${base}/proizvodi` },
  ];
}

export const STAFF_BASE = "/osoblje";
export const OWNER_STAFF_BASE = "/panel/porudzbine";

export const STAFF_NAV = staffNav(STAFF_BASE);

/** Čista funkcija: da li je tab aktivan za trenutnu putanju. „Aktivne“ (href === base) je aktivan samo na tačnoj ruti. */
export function isStaffTabActive(href: string, pathname: string, base: string = STAFF_BASE): boolean {
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (href === base) return path === base;
  return path === href || path.startsWith(`${href}/`);
}
