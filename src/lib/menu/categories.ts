import { z } from "zod";

export const CATEGORY_NAME_MAX = 60;

/** Dijeljena zod šema: koristi je i forma i server. */
export const categoryNameSchema = z
  .string()
  .transform((s) => s.trim())
  .pipe(z.string().min(1, "nameRequired").max(CATEGORY_NAME_MAX, "nameTooLong"));

const idSchema = z.string().uuid("invalidInput");
export const createCategorySchema = z.object({ name: categoryNameSchema });
export const renameCategorySchema = z.object({ id: idSchema, name: categoryNameSchema });
export const deleteCategorySchema = z.object({ id: idSchema });

export type CategoryErrorKey = "nameRequired" | "nameTooLong" | "invalidInput" | "forbidden" | "notFound" | "generic";
export type CategoryResult = { ok: true } | { ok: false; error: CategoryErrorKey };

export type CategoryActor = { venueId: string } | null;

export type CategoryDeps = {
  /** Vraća lokal vlasnika ili null ako korisnik nije vlasnik aktivnog lokala. */
  actor: () => Promise<CategoryActor>;
  nextPosition: (venueId: string) => Promise<number>;
  insert: (row: { venue_id: string; name: string; position: number }) => Promise<{ error: unknown }>;
  update: (venueId: string, id: string, name: string) => Promise<{ data: { id: string }[] | null; error: unknown }>;
  remove: (venueId: string, id: string) => Promise<{ data: { id: string }[] | null; error: unknown }>;
};

function zodKey(issues: { message: string }[]): CategoryErrorKey {
  const m = issues[0]?.message;
  return m === "nameRequired" || m === "nameTooLong" ? m : "invalidInput";
}

export async function createCategory(deps: CategoryDeps, raw: unknown): Promise<CategoryResult> {
  const p = createCategorySchema.safeParse(raw);
  if (!p.success) return { ok: false, error: zodKey(p.error.issues) };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const position = await deps.nextPosition(actor.venueId);
  const r = await deps.insert({ venue_id: actor.venueId, name: p.data.name, position });
  return r.error ? { ok: false, error: "generic" } : { ok: true };
}

export async function renameCategory(deps: CategoryDeps, raw: unknown): Promise<CategoryResult> {
  const p = renameCategorySchema.safeParse(raw);
  if (!p.success) return { ok: false, error: zodKey(p.error.issues) };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const r = await deps.update(actor.venueId, p.data.id, p.data.name);
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  return { ok: true };
}

/** Briše kategoriju (proizvodi se brišu kaskadno u bazi). */
export async function deleteCategory(deps: CategoryDeps, raw: unknown): Promise<CategoryResult> {
  const p = deleteCategorySchema.safeParse(raw);
  if (!p.success) return { ok: false, error: "invalidInput" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const r = await deps.remove(actor.venueId, p.data.id);
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  return { ok: true };
}
