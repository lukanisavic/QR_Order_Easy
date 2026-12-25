// F213 (AS-198, AS-200): grupe menija. Iste vrijednosti dozvoljava baza
// (categories.menu_group, venues.first_menu_group).
export const MENU_GROUPS = ["pice", "hrana"] as const;
export type MenuGroup = (typeof MENU_GROUPS)[number];
export const DEFAULT_MENU_GROUP: MenuGroup = "pice";

/** Vrijednost iz baze/RPC-a u grupu; sve nepoznato (i staru bazu bez polja) tretira kao „Piće“. */
export function toMenuGroup(value: unknown): MenuGroup {
  return value === "hrana" ? "hrana" : DEFAULT_MENU_GROUP;
}
