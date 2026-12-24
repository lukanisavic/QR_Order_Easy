// F061: „trenutno nema“ za zaposlene (AS-079, AS-080, AS-081). Čista logika: grupisanje, pretraga, akcija sa izričitom vrijednošću.
import { z } from "zod";
import { normalizeSearch } from "@/lib/admin/venues";

export type StaffCategory = { id: string; name: string; position: number; created_at: string };
export type StaffProduct = { id: string; category_id: string; name: string; position: number; is_unavailable: boolean; created_at?: string };
export type ProductGroup = { category: StaffCategory; products: StaffProduct[] };

/** Isti redoslijed kao na meniju gosta: kategorije (position, created_at, id), proizvodi (position, created_at, id). */
export function groupProducts(categories: readonly StaffCategory[], products: readonly StaffProduct[], query = ""): ProductGroup[] {
  const q = normalizeSearch(query);
  const cats = [...categories].sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  const groups: ProductGroup[] = [];
  for (const category of cats) {
    const list = products
      .filter((p) => p.category_id === category.id && (q === "" || normalizeSearch(p.name).includes(q)))
      .sort((a, b) => a.position - b.position || (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id));
    if (list.length > 0) groups.push({ category, products: list });
  }
  return groups;
}

/** Zamjena jednog proizvoda u listi (nakon izmjene); nepoznat id ostavlja listu istom. */
export function applyAvailability(list: readonly StaffProduct[], id: string, unavailable: boolean): StaffProduct[] {
  return list.map((p) => (p.id === id ? { ...p, is_unavailable: unavailable } : p));
}

/** Dijeljena zod šema: koristi je i klijent i server. Vrijednost je izričita (nema / ima), nikad „obrni“. */
export const setAvailabilitySchema = z.object({ productId: z.string().uuid(), unavailable: z.boolean() });

export type AvailabilityError = "invalid_input" | "forbidden" | "not_found" | "generic";
export type AvailabilityResult = { ok: true; unavailable: boolean } | { ok: false; error: AvailabilityError };

export type AvailabilityDeps = {
  actor: () => Promise<{ venueId: string } | null>;
  /** Mijenja samo is_unavailable u lokalu aktera; vraća broj izmijenjenih redova. */
  update: (venueId: string, productId: string, unavailable: boolean) => Promise<{ count: number; error: unknown }>;
};

export async function setAvailability(deps: AvailabilityDeps, raw: unknown): Promise<AvailabilityResult> {
  const p = setAvailabilitySchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalid_input" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const res = await deps.update(actor.venueId, p.data.productId, p.data.unavailable);
  if (res.error) return { ok: false, error: "generic" };
  // Nula izmijenjenih redova nije uspjeh (proizvod ne postoji ili je u drugom lokalu).
  if (res.count === 0) return { ok: false, error: "not_found" };
  return { ok: true, unavailable: p.data.unavailable };
}
