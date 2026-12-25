import { z } from "zod";
import { findGalleryImage, galleryUrl } from "@/lib/menu/gallery";
import type { ImageDeps, ImageResult } from "@/lib/menu/category-image";

export const galleryKeySchema = z.string().min(1).max(40);

export type GalleryDeps = Pick<ImageDeps, "actor" | "categoryExists" | "setImageUrl" | "removeObject" | "pathFromUrl" | "currentUrl" | "reportError">;

/** Vlasnik bira sliku iz ugrađene galerije: u bazu ide samo relativna putanja poznate slike (nikad proizvoljan URL). */
export async function selectGalleryImage(deps: GalleryDeps, categoryId: unknown, galleryKey: unknown): Promise<ImageResult> {
  const idP = z.string().uuid().safeParse(categoryId);
  if (!idP.success) return { ok: false, error: "invalidInput" };
  const keyP = galleryKeySchema.safeParse(galleryKey);
  const img = keyP.success ? findGalleryImage(keyP.data) : null;
  if (!img) return { ok: false, error: "invalidInput" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const exists = await deps.categoryExists(actor.venueId, idP.data);
  if (exists === null) return { ok: false, error: "generic" };
  if (!exists) return { ok: false, error: "notFound" };
  const old = await deps.currentUrl(actor.venueId, idP.data).catch((e) => {
    deps.reportError?.(e);
    return null;
  });
  const url = galleryUrl(img);
  const upd = await deps.setImageUrl(actor.venueId, idP.data, url);
  if (upd.error) return { ok: false, error: "generic" };
  if (!upd.data || upd.data.length === 0) return { ok: false, error: "notFound" };
  const oldPath = old ? deps.pathFromUrl(old) : null;
  if (oldPath) await deps.removeObject(oldPath);
  return { ok: true, url };
}
