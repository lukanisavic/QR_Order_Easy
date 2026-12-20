export type StaffNavKey = "active" | "tables" | "history" | "products";

export const STAFF_NAV: ReadonlyArray<{ key: StaffNavKey; href: string }> = [
  { key: "active", href: "/osoblje" },
  { key: "tables", href: "/osoblje/stolovi" },
  { key: "history", href: "/osoblje/istorija" },
  { key: "products", href: "/osoblje/proizvodi" },
];

/** Čista funkcija: da li je tab aktivan za trenutnu putanju. „Aktivne“ je aktivan samo na tačnoj ruti. */
export function isStaffTabActive(href: string, pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (href === "/osoblje") return path === "/osoblje";
  return path === href || path.startsWith(`${href}/`);
}
