/**
 * F203 (AS-119): ako fajla prve slike menija više nema u Storage-u, preglednik to sazna tek poslije hydration-a (na sporoj
 * mobilnoj vezi poslije ~4 s), pa zamjenska slika kasni. Zato server prije slanja HTML-a provjeri samo tu jednu sliku
 * (HEAD) i nepostojeću izostavi, da prioritet odmah dobije sljedeća. Galerija ("/galerija/...") se ne provjerava.
 * Sve osim jasnog "nema" (mreža, rok, 5xx) ostavlja sliku kakva jeste; taj slučaj i dalje hvata klijent (onError).
 *
 * F230 (AS-119): gost do kraja provjere ne vidi ništa, pa sve provjere zajedno imaju rok od 150 ms (ranije do
 * 3 x 500 ms). 95% odgovora Storage-a stiže za manje od 100 ms (Supabase logovi, 2026-12-26).
 */
import { DEFAULT_MENU_GROUP, toMenuGroup, type MenuGroup } from "@/lib/menu/groups";
import { getVisibleCategories, openingGroup } from "./categories";
import type { GuestCategory, GuestProduct } from "./resolve";

const MAX_CHECKS = 3;
export const IMAGE_CHECK_BUDGET_MS = 150;

async function isGone(url: string, signal: AbortSignal): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD", cache: "no-store", signal });
    // Supabase Storage za nepostojeći javni objekat vraća 400 (ne 404)
    return res.status === 400 || res.status === 404;
  } catch {
    return false;
  }
}

export async function dropMissingFirstImages(
  categories: GuestCategory[],
  products: GuestProduct[],
  firstGroup: MenuGroup = DEFAULT_MENU_GROUP,
): Promise<GuestCategory[]> {
  const gone = new Set<string>();
  // F228: samo kategorije grupe na kojoj se meni otvara su na prvom ekranu
  const visible = getVisibleCategories(categories, products);
  const group = openingGroup(visible, firstGroup);
  const candidates = visible.filter((c) => toMenuGroup(c.menu_group) === group && c.image_url);
  // jedan rok za sve provjere zajedno
  const signal = AbortSignal.timeout(IMAGE_CHECK_BUDGET_MS);
  for (const c of candidates.slice(0, MAX_CHECKS)) {
    if (!/^https?:/.test(c.image_url!) || !(await isGone(c.image_url!, signal))) break;
    gone.add(c.id);
  }
  return gone.size ? categories.map((c) => (gone.has(c.id) ? { ...c, image_url: null } : c)) : categories;
}
