import { z } from "zod";
import { removeUnlessInUse, sweepOrphans, type StoredObject } from "@/lib/storage/image-cleanup";

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_BUCKET = "venue-images";
/**
 * F201 (AS-119): najmanji odnos širina/visina slike kategorije pri otpremanju; viša (uspravna) slika se centralno isiječe.
 * 1 jer je najuži prikaz kvadratna sličica u listi kategorija (vlasnik i superadmin), a kartica gosta je šira (1,7 do 4):
 * uz object-cover nijedan prikaz ne gubi ništa što se i ranije vidjelo. Veći odnos (npr. 2:1) bi sličici odsjekao bočne dijelove.
 */
export const CATEGORY_IMAGE_MIN_ASPECT = 1;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const IMAGE_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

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

/** Putanja koju klijent smije poslati: samo folder tog lokala, ta kategorija, ime sa UUID-om. */
export function categoryImagePathRegex(venueId: string, categoryId: string): RegExp {
  return new RegExp(`^${venueId}/categories/${categoryId}-[0-9a-f-]{36}\\.(jpg|png|webp)$`);
}

export type ImageDeps = {
  actor: () => Promise<{ venueId: string } | null>;
  categoryExists: (venueId: string, id: string) => Promise<boolean | null>;
  /** Bajtovi objekta iz storage-a (već otpremljenog direktno iz browsera); null = ne postoji / nije čitljiv. */
  download: (path: string) => Promise<Uint8Array | null>;
  publicUrl: (path: string) => string;
  setImageUrl: (venueId: string, id: string, url: string) => Promise<{ data: { id: string }[] | null; error: unknown }>;
  removeObject: (path: string) => Promise<void>;
  pathFromUrl: (url: string) => string | null;
  /** Vrijednost `image_url` kategorije; baca grešku ako se ne može pročitati. */
  currentUrl: (venueId: string, id: string) => Promise<string | null>;
  /** Putanje na koje pokazuje bilo koja kategorija lokala; baca grešku ako lista nije potpuna. */
  referencedPaths?: (venueId: string) => Promise<ReadonlySet<string>>;
  /** Objekti u `<venue>/categories/` — za čišćenje otpremljenih a nepovezanih slika. */
  listImageObjects?: (venueId: string) => Promise<StoredObject[]>;
  now?: () => number;
  reportError?: (e: unknown) => void;
};

/**
 * Slika ide iz browsera direktno u Supabase Storage (zaobilazi Vercel limit 4,5 MB tijela zahtjeva).
 * Server samo prima putanju, provjerava da je u folderu lokala vlasnika i da objekat stvarno
 * ima dozvoljen tip (magic bytes) i veličinu, pa tek onda upisuje URL u kategoriju.
 */
export async function confirmCategoryImage(deps: ImageDeps, categoryId: unknown, path: unknown): Promise<ImageResult> {
  const idP = categoryIdSchema.safeParse(categoryId);
  if (!idP.success || typeof path !== "string") return { ok: false, error: "invalidInput" };
  const actor = await deps.actor();
  if (!actor) return { ok: false, error: "forbidden" };
  if (!categoryImagePathRegex(actor.venueId, idP.data).test(path)) return { ok: false, error: "forbidden" };
  const exists = await deps.categoryExists(actor.venueId, idP.data);
  if (exists === null) return { ok: false, error: "generic" };
  if (!exists) {
    await deps.removeObject(path);
    return { ok: false, error: "notFound" };
  }
  const storedPath = async () => {
    const value = await deps.currentUrl(actor.venueId, idP.data);
    return value ? deps.pathFromUrl(value) : null;
  };
  const bytes = await deps.download(path);
  if (!bytes) return { ok: false, error: "imageRequired" };
  const sniffed = sniffImageType(bytes);
  const bad: ImageErrorKey | null = bytes.length > IMAGE_MAX_BYTES ? "imageTooLarge" : !sniffed || !path.endsWith(`.${IMAGE_EXT[sniffed]}`) ? "imageBadType" : null;
  if (bad) {
    await removeUnlessInUse(deps, storedPath, path);
    return { ok: false, error: bad };
  }
  const old = await deps.currentUrl(actor.venueId, idP.data).catch((e) => {
    deps.reportError?.(e);
    return null;
  });
  const url = deps.publicUrl(path);
  const upd = await deps.setImageUrl(actor.venueId, idP.data, path);
  // Greška upisa: odgovor je možda izgubljen, a upis prošao ili još traje. Objekat ostaje serverskom čišćenju.
  if (upd.error) return { ok: false, error: "generic" };
  if (!upd.data || upd.data.length === 0) {
    await removeUnlessInUse(deps, storedPath, path);
    return { ok: false, error: "notFound" };
  }
  // Upis je uspio: čišćenje ne smije pretvoriti rezultat u grešku.
  try {
    const oldPath = old ? deps.pathFromUrl(old) : null;
    if (oldPath && oldPath !== path) await removeUnlessInUse(deps, storedPath, oldPath);
  } catch (e) {
    deps.reportError?.(e);
  }
  await sweepCategoryImages(deps, actor.venueId, path);
  return { ok: true, url };
}

/** Bilo koja slika kategorije u folderu lokala. */
function categoryObjectRegex(venueId: string): RegExp {
  return new RegExp(`^${venueId}/categories/[0-9a-f-]{36}-[0-9a-f-]{36}\\.(jpg|png|webp)$`);
}

async function sweepCategoryImages(deps: ImageDeps, venueId: string, keepPath: string): Promise<void> {
  const { listImageObjects, referencedPaths } = deps;
  if (!listImageObjects || !referencedPaths) return;
  await sweepOrphans(deps, {
    list: () => listImageObjects(venueId),
    inUse: async () => {
      const used = await referencedPaths(venueId);
      return used.size > 0 ? used : null; // upravo smo upisali sliku: prazna lista znači da redove ne vidimo
    },
    pattern: categoryObjectRegex(venueId),
    keepPath,
  });
}
