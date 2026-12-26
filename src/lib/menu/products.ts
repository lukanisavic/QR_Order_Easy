import { z } from "zod";
import { parsePriceInput } from "@/lib/format/price";

export const PRODUCT_NAME_MAX = 120;
export const PRODUCT_DESCRIPTION_MAX = 1000;

const idSchema = z.string().uuid("invalidInput");

/** Dijeljena zod šema: koristi je i forma i server. Cijena se izvodi u broj (EUR). */
export const productFieldsSchema = z.object({
  name: z
    .string()
    .transform((s) => s.trim())
    .pipe(z.string().min(1, "nameRequired").max(PRODUCT_NAME_MAX, "nameTooLong")),
  description: z
    .string()
    .nullish()
    .transform((s) => (s ?? "").trim())
    .pipe(z.string().max(PRODUCT_DESCRIPTION_MAX, "descriptionTooLong"))
    .transform((s) => (s === "" ? null : s)),
  price: z.unknown().transform((v, ctx) => {
    const n = parsePriceInput(v);
    if (n === null) {
      ctx.addIssue({ code: "custom", message: "priceInvalid" });
      return z.NEVER;
    }
    return n;
  }),
  categoryId: z.string().min(1, "categoryRequired").pipe(idSchema),
});

export const createProductSchema = productFieldsSchema;
export const updateProductSchema = productFieldsSchema.extend({ id: idSchema });
export const deleteProductSchema = z.object({ id: idSchema });

export type ProductErrorKey =
  | "nameRequired"
  | "nameTooLong"
  | "descriptionTooLong"
  | "priceInvalid"
  | "categoryRequired"
  | "invalidInput"
  | "forbidden"
  | "notFound"
  | "generic";
export type ProductResult = { ok: true } | { ok: false; error: ProductErrorKey };

const KEYS: ProductErrorKey[] = ["nameRequired", "nameTooLong", "descriptionTooLong", "priceInvalid", "categoryRequired"];
export function productErrorKey(issues: { message: string }[]): ProductErrorKey {
  const m = issues[0]?.message as ProductErrorKey | undefined;
  return m && KEYS.includes(m) ? m : "invalidInput";
}

/** Prvo polje sa greškom -> ključ po polju (za prikaz uz polje). */
export function fieldErrors(raw: unknown): Partial<Record<"name" | "description" | "price" | "categoryId", ProductErrorKey>> {
  const p = productFieldsSchema.safeParse(raw);
  const out: Partial<Record<"name" | "description" | "price" | "categoryId", ProductErrorKey>> = {};
  if (p.success) return out;
  for (const i of p.error.issues) {
    const f = i.path[0] as "name" | "description" | "price" | "categoryId" | undefined;
    if (f && !out[f]) out[f] = productErrorKey([i]);
  }
  return out;
}

export type ProductRow = { venue_id: string; category_id: string; name: string; description: string | null; price: number; position: number };
export type ProductActor = { venueId: string } | null;
export type ProductDeps = {
  actor: () => Promise<ProductActor>;
  /** Da li kategorija pripada lokalu; null = baza nije odgovorila (F226: opšta greška, ne „nije pronađeno“). */
  categoryExists: (venueId: string, categoryId: string) => Promise<boolean | null>;
  nextPosition: (venueId: string, categoryId: string) => Promise<number>;
  insert: (row: ProductRow) => Promise<{ error: unknown }>;
  update: (venueId: string, id: string, patch: { category_id: string; name: string; description: string | null; price: number }) => Promise<{ data: { id: string }[] | null; error: unknown }>;
  remove: (venueId: string, id: string) => Promise<{ data: { id: string }[] | null; error: unknown }>;
};

export async function createProduct(deps: ProductDeps, raw: unknown): Promise<ProductResult> {
  const p = createProductSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: productErrorKey(p.error.issues) };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const exists = await deps.categoryExists(actor.venueId, p.data.categoryId);
  if (exists === null) return { ok: false, error: "generic" };
  if (!exists) return { ok: false, error: "notFound" };
  const position = await deps.nextPosition(actor.venueId, p.data.categoryId);
  const r = await deps.insert({ venue_id: actor.venueId, category_id: p.data.categoryId, name: p.data.name, description: p.data.description, price: p.data.price, position });
  return r.error ? { ok: false, error: "generic" } : { ok: true };
}

export async function updateProduct(deps: ProductDeps, raw: unknown): Promise<ProductResult> {
  const p = updateProductSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: productErrorKey(p.error.issues) };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const exists = await deps.categoryExists(actor.venueId, p.data.categoryId);
  if (exists === null) return { ok: false, error: "generic" };
  if (!exists) return { ok: false, error: "notFound" };
  const r = await deps.update(actor.venueId, p.data.id, { category_id: p.data.categoryId, name: p.data.name, description: p.data.description, price: p.data.price });
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  return { ok: true };
}

/** Trajno briše proizvod. */
export async function deleteProduct(deps: ProductDeps, raw: unknown): Promise<ProductResult> {
  const p = deleteProductSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalidInput" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const r = await deps.remove(actor.venueId, p.data.id);
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  return { ok: true };
}

const priceOnlySchema = z.object({
  id: idSchema,
  price: z.unknown().transform((v, ctx) => {
    const n = parsePriceInput(v);
    if (n === null) {
      ctx.addIssue({ code: "custom", message: "priceInvalid" });
      return z.NEVER;
    }
    return n;
  }),
});
const hiddenSchema = z.object({ id: idSchema, hidden: z.boolean() });

export type ProductPatchDeps = {
  actor: () => Promise<ProductActor>;
  patch: (venueId: string, id: string, patch: { price: number } | { is_hidden: boolean }) => Promise<{ data: { id: string }[] | null; error: unknown }>;
};

async function applyPatch(deps: ProductPatchDeps, id: string, patch: { price: number } | { is_hidden: boolean }): Promise<ProductResult> {
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const r = await deps.patch(actor.venueId, id, patch);
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  return { ok: true };
}

/** Brza izmjena samo cijene (gost čita svježe iz baze pri sljedećem otvaranju). */
export async function updateProductPrice(deps: ProductPatchDeps, raw: unknown): Promise<ProductResult> {
  const p = priceOnlySchema.safeParse(raw);
  if (!p.success) return { ok: false, error: productErrorKey(p.error.issues) };
  return applyPatch(deps, p.data.id, { price: p.data.price });
}

/** Sakrij/prikaži proizvod gostu. */
export async function setProductHidden(deps: ProductPatchDeps, raw: unknown): Promise<ProductResult> {
  const p = hiddenSchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalidInput" };
  return applyPatch(deps, p.data.id, { is_hidden: p.data.hidden });
}
