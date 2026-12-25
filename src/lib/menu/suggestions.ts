// F214 (AS-206): gotovi prijedlozi kategorija (design-decisions.md „Dopune“). Nazivi su na srpskom jer je meni gosta srpski.
import type { MenuGroup } from "@/lib/menu/groups";

export type CategorySuggestion = {
  name: string;
  group: MenuGroup;
  /** Ključ slike u galeriji; null = nema odgovarajuće fotografije (prikazuje se ikonica). */
  galleryKey: string | null;
  /** Drugi nazivi pod kojima lokal možda već ima istu kategoriju. */
  aliases?: readonly string[];
};

export const CATEGORY_SUGGESTIONS: readonly CategorySuggestion[] = [
  { name: "Kafa", group: "pice", galleryKey: "kafa" },
  { name: "Čaj", group: "pice", galleryKey: "caj" },
  { name: "Sokovi", group: "pice", galleryKey: "sokovi" },
  { name: "Pivo", group: "pice", galleryKey: "pivo" },
  { name: "Vino", group: "pice", galleryKey: "vino" },
  { name: "Kokteli", group: "pice", galleryKey: "kokteli" },
  { name: "Žestoka pića", group: "pice", galleryKey: null },
  { name: "Doručak", group: "hrana", galleryKey: "dorucak" },
  { name: "Predjela", group: "hrana", galleryKey: null },
  { name: "Supe", group: "hrana", galleryKey: "supe" },
  { name: "Salate", group: "hrana", galleryKey: "salate" },
  { name: "Sendviči", group: "hrana", galleryKey: "sendvici" },
  { name: "Burgeri", group: "hrana", galleryKey: "burgeri" },
  { name: "Pizze", group: "hrana", galleryKey: "pice" },
  { name: "Tjestenina", group: "hrana", galleryKey: "tjestenina" },
  { name: "Roštilj", group: "hrana", galleryKey: "rostilj" },
  { name: "Glavna jela", group: "hrana", galleryKey: "glavna-jela" },
  { name: "Dezerti", group: "hrana", galleryKey: "deserti", aliases: ["Deserti"] },
];

/** Poređenje naziva bez razlike u velikim slovima, kvačicama i razmacima („sendvici“ = „Sendviči“). */
function nameKey(name: string): string {
  return name.trim().toLowerCase().replace(/đ/g, "dj").normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ");
}

/** Prijedlozi jedne grupe koje lokal još nema (ni u jednoj grupi). */
export function availableSuggestions(group: MenuGroup, existingNames: readonly string[]): CategorySuggestion[] {
  const used = new Set(existingNames.map(nameKey));
  return CATEGORY_SUGGESTIONS.filter((s) => s.group === group && ![s.name, ...(s.aliases ?? [])].some((n) => used.has(nameKey(n))));
}
