import { z } from "zod";
import { findGalleryImage, galleryUrl } from "@/lib/menu/gallery";
import { MENU_GROUPS, type MenuGroup } from "@/lib/menu/groups";

export const CATEGORY_NAME_MAX = 60;

/** Dijeljena zod šema: koristi je i forma i server. */
export const categoryNameSchema = z
  .string()
  .transform((s) => s.trim())
  .pipe(z.string().min(1, "nameRequired").max(CATEGORY_NAME_MAX, "nameTooLong"));

const idSchema = z.string().uuid("invalidInput");
const menuGroupSchema = z.enum(MENU_GROUPS).optional();
/** F214: grupa i slika iz galerije su opcioni; bez grupe baza upisuje „pice“. */
export const createCategorySchema = z.object({ name: categoryNameSchema, menuGroup: menuGroupSchema, galleryKey: z.string().max(40).optional() });
export const renameCategorySchema = z.object({ id: idSchema, name: categoryNameSchema, menuGroup: menuGroupSchema });
export const deleteCategorySchema = z.object({ id: idSchema });

export type CategoryErrorKey = "nameRequired" | "nameTooLong" | "invalidInput" | "forbidden" | "notFound" | "generic";
export type CategoryResult = { ok: true } | { ok: false; error: CategoryErrorKey };

export type CategoryActor = { venueId: string } | null;

export type CategoryDeps = {
  /** Vraća lokal vlasnika ili null ako korisnik nije vlasnik aktivnog lokala. */
  actor: () => Promise<CategoryActor>;
  nextPosition: (venueId: string) => Promise<number>;
  insert: (row: { venue_id: string; name: string; position: number; menu_group?: MenuGroup; image_url?: string }) => Promise<{ error: unknown }>;
  update: (venueId: string, id: string, name: string, menuGroup?: MenuGroup) => Promise<{ data: { id: string }[] | null; error: unknown }>;
  remove: (venueId: string, id: string) => Promise<{ data: { id: string }[] | null; error: unknown }>;
  /** Slika kategorije prije brisanja (best effort). */
  currentImageUrl?: (venueId: string, id: string) => Promise<string | null>;
  /** Putanja objekta u našem bucketu ili null (npr. ugrađena galerija). */
  pathFromUrl?: (url: string) => string | null;
  /** Baca grešku ako brisanje objekta ne uspije (da se može prijaviti, ne progutati). */
  removeObject?: (path: string) => Promise<void>;
  /** Prijava (Sentry) greške čitanja slike ili brisanja objekta; brisanje kategorije se ne prekida. */
  reportError?: (e: unknown) => void;
};

function zodKey(issues: { message: string }[]): CategoryErrorKey {
  const m = issues[0]?.message;
  return m === "nameRequired" || m === "nameTooLong" ? m : "invalidInput";
}

export async function createCategory(deps: CategoryDeps, raw: unknown): Promise<CategoryResult> {
  const p = createCategorySchema.safeParse(raw);
  if (!p.success) return { ok: false, error: zodKey(p.error.issues) };
  const { name, menuGroup, galleryKey } = p.data;
  // Samo poznata slika iz galerije; u bazu ide njena relativna putanja, nikad URL iz zahtjeva.
  const image = galleryKey === undefined ? null : findGalleryImage(galleryKey);
  if (galleryKey !== undefined && !image) return { ok: false, error: "invalidInput" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const position = await deps.nextPosition(actor.venueId);
  const r = await deps.insert({ venue_id: actor.venueId, name, position, ...(menuGroup && { menu_group: menuGroup }), ...(image && { image_url: galleryUrl(image) }) });
  return r.error ? { ok: false, error: "generic" } : { ok: true };
}

export async function renameCategory(deps: CategoryDeps, raw: unknown): Promise<CategoryResult> {
  const p = renameCategorySchema.safeParse(raw);
  if (!p.success) return { ok: false, error: zodKey(p.error.issues) };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const { id, name, menuGroup } = p.data;
  const r = menuGroup ? await deps.update(actor.venueId, id, name, menuGroup) : await deps.update(actor.venueId, id, name);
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
  let imageUrl: string | null = null;
  try {
    imageUrl = deps.currentImageUrl ? await deps.currentImageUrl(actor.venueId, p.data.id) : null;
  } catch (e) {
    imageUrl = null;
    deps.reportError?.(e);
  }
  const r = await deps.remove(actor.venueId, p.data.id);
  if (r.error) return { ok: false, error: "generic" };
  if (!r.data || r.data.length === 0) return { ok: false, error: "notFound" };
  // Brisanje osiroćenog fajla: samo iz našeg bucketa i samo u folderu ovog lokala; greška ne ruši brisanje.
  if (imageUrl && deps.pathFromUrl && deps.removeObject) {
    const path = deps.pathFromUrl(imageUrl);
    if (path && path.startsWith(`${actor.venueId}/`) && !path.includes("..")) {
      try {
        await deps.removeObject(path);
      } catch (e) {
        deps.reportError?.(e);
      }
    }
  }
  return { ok: true };
}

// ---- Redosljed (F029) ----

export const reorderCategoriesSchema = z.object({ ids: z.array(idSchema).min(1).max(200) });

/** Čista funkcija: pomjera element za jedno mjesto; van granica vraća isti redosljed. */
export function moveId(ids: string[], id: string, direction: "up" | "down"): string[] {
  const i = ids.indexOf(id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) return ids;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export type ReorderDeps = {
  actor: () => Promise<CategoryActor>;
  listIds: (venueId: string) => Promise<string[] | null>;
  /** Jedna atomska operacija (RPC): postavlja position = indeks+1; vraća broj promijenjenih redova. */
  applyOrder: (venueId: string, ids: string[]) => Promise<{ count: number | null; error: unknown }>;
};

/** Postavlja position = indeks+1 za kategorije lokala; lista mora tačno odgovarati kategorijama lokala. */
export async function reorderCategories(deps: ReorderDeps, raw: unknown): Promise<CategoryResult> {
  const p = reorderCategoriesSchema.safeParse(raw);
  if (!p.success || new Set(p.data.ids).size !== p.data.ids.length) return { ok: false, error: "invalidInput" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const existing = await deps.listIds(actor.venueId);
  if (!existing) return { ok: false, error: "generic" };
  const a = [...existing].sort().join();
  const b = [...p.data.ids].sort().join();
  if (a !== b) return { ok: false, error: "notFound" };
  const r = await deps.applyOrder(actor.venueId, p.data.ids);
  if (r.error || r.count === null) return { ok: false, error: "generic" };
  // 0 (ili manje od očekivanog) promijenjenih redova nikad nije uspjeh (npr. RLS je sakrio redove).
  if (r.count !== p.data.ids.length) return { ok: false, error: "notFound" };
  return { ok: true };
}
