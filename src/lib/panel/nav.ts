export type PanelNavKey =
  | "home"
  | "orders"
  | "tables"
  | "categories"
  | "products"
  | "staff"
  | "stats"
  | "settings";

export const PANEL_NAV: ReadonlyArray<{ key: PanelNavKey; href: string }> = [
  { key: "home", href: "/panel" },
  { key: "orders", href: "/panel/porudzbine" },
  { key: "tables", href: "/panel/stolovi" },
  { key: "categories", href: "/panel/kategorije" },
  { key: "products", href: "/panel/proizvodi" },
  { key: "staff", href: "/panel/zaposleni" },
  { key: "stats", href: "/panel/statistika" },
  { key: "settings", href: "/panel/podesavanja" },
];

/** Čista funkcija: da li je stavka menija aktivna za trenutnu putanju. Početna je aktivna samo na tačnoj ruti. */
export function isNavActive(href: string, pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (href === "/panel") return path === "/panel";
  return path === href || path.startsWith(`${href}/`);
}
