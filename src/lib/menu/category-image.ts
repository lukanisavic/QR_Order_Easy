import { z } from "zod";

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_BUCKET = "venue-images";
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export type ImageErrorKey = "imageTooLarge" | "imageBadType" | "imageRequired" | "invalidInput" | "forbidden" | "notFound" | "generic";
export type ImageResult = { ok: true; url: string } | { ok: false; error: ImageErrorKey };

/** Klijent + server: provjera tipa i veličine prije slanja. */
export function validateImageMeta(file: { type: string; size: number }): ImageErrorKey | null {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.type)) return "imageBadType";
  if (file.size > IMAGE_MAX_BYTES) return "imageTooLarge";
  if (file.size <= 0) return "imageRequired";
  return null;
}

/** Server: stvarni sadržaj mora odgovarati deklarisanom tipu (magic bytes). */
export function sniffImageType(b: Uint8Array): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b.length >= 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export const categoryIdSchema = z.string().uuid("invalidInput");

export type ImageDeps = {
  actor: () => Promise<{ venueId: string } | null>;
  categoryExists: (venueId: string, id: string) => Promise<boolean | null>;
  upload: (path: string, bytes: Uint8Array, contentType: string) => Promise<{ url: string | null; error: unknown }>;
  setImageUrl: (venueId: string, id: string, url: string) => Promise<{ data: { id: string }[] | null; error: unknown }>;
  removeObject: (path: string) => Promise<void>;
  pathFromUrl: (url: string) => string | null;
  currentUrl: (venueId: string, id: string) => Promise<string | null>;
};

export type UploadFile = { type: string; size: number; arrayBuffer: () => Promise<ArrayBuffer> };

export async function uploadCategoryImage(deps: ImageDeps, categoryId: unknown, file: unknown, newId: () => string): Promise<ImageResult> {
  const idP = categoryIdSchema.safeParse(categoryId);
  if (!idP.success) return { ok: false, error: "invalidInput" };
  if (!file || typeof file !== "object" || typeof (file as UploadFile).arrayBuffer !== "function") return { ok: false, error: "imageRequired" };
  const f = file as UploadFile;
  const meta = validateImageMeta(f);
  if (meta) return { ok: false, error: meta };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  const exists = await deps.categoryExists(actor.venueId, idP.data);
  if (exists === null) return { ok: false, error: "generic" };
  if (!exists) return { ok: false, error: "notFound" };
  const bytes = new Uint8Array(await f.arrayBuffer());
  if (bytes.length > IMAGE_MAX_BYTES) return { ok: false, error: "imageTooLarge" };
  const sniffed = sniffImageType(bytes);
  if (!sniffed || sniffed !== f.type) return { ok: false, error: "imageBadType" };
  const old = await deps.currentUrl(actor.venueId, idP.data);
  const path = `${actor.venueId}/categories/${idP.data}-${newId()}.${EXT[sniffed]}`;
  const up = await deps.upload(path, bytes, sniffed);
  if (up.error || !up.url) return { ok: false, error: "generic" };
  const upd = await deps.setImageUrl(actor.venueId, idP.data, up.url);
  if (upd.error || !upd.data || upd.data.length === 0) {
    await deps.removeObject(path);
    return { ok: false, error: upd.error ? "generic" : "notFound" };
  }
  const oldPath = old ? deps.pathFromUrl(old) : null;
  if (oldPath && oldPath !== path) await deps.removeObject(oldPath);
  return { ok: true, url: up.url };
}
