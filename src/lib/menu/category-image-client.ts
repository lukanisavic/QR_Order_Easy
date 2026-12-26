import { CATEGORY_IMAGE_MIN_ASPECT, IMAGE_BUCKET, IMAGE_EXT, type ImageResult } from "@/lib/menu/category-image";
import { compressImage } from "@/lib/menu/image-compress";
import { isDefiniteRefusal } from "@/lib/storage/image-cleanup";
import { reportFailure } from "@/lib/report-failure-client";

export type DirectUploadDeps = {
  compress: typeof compressImage;
  /** Direktan upload u Supabase Storage iz browsera (ne ide kroz Next.js/Vercel funkciju). */
  storageUpload: (path: string, blob: Blob) => Promise<{ error: { message?: string; statusCode?: string | number } | null }>;
  /** Najbolji pokušaj brisanja otpremljenog objekta kad ga server sigurno odbije. */
  storageRemove?: (path: string) => Promise<void>;
  confirm: (input: { categoryId: string; path: string }) => Promise<ImageResult>;
  newId: () => string;
  /** F214 (AS-067): putanja koju baza trenutno ima za kategoriju — provjera kad je odgovor servera izgubljen. */
  readStoredImage?: (categoryId: string) => Promise<string | null>;
};

/**
 * Klijentski tok: smanji sliku, otpremi je u `venue-images/<venueId>/categories/...`,
 * pa serveru pošalji samo putanju. Storage politike (vlasnik + lokal aktivan) štite upis.
 */
export async function uploadCategoryImageDirect(deps: DirectUploadDeps, venueId: string, formData: FormData): Promise<ImageResult> {
  const categoryId = formData.get("categoryId");
  const file = formData.get("file");
  if (typeof categoryId !== "string" || !(file instanceof Blob) || file.size === 0) return { ok: false, error: "imageRequired" };
  const c = await deps.compress(file as File, { minAspect: CATEGORY_IMAGE_MIN_ASPECT });
  if (!c.ok) return c;
  const ext = IMAGE_EXT[c.blob.type];
  if (!ext) return { ok: false, error: "imageBadType" };
  const path = `${venueId}/categories/${categoryId}-${deps.newId()}.${ext}`;
  const up = await deps.storageUpload(path, c.blob);
  if (up.error) {
    const denied = String(up.error.statusCode) === "403" || /row-level security|unauthorized|not authorized/i.test(up.error.message ?? "");
    if (!denied) reportFailure("category image upload failed", up.error);
    return { ok: false, error: denied ? "forbidden" : "generic" };
  }
  const cleanup = async () => {
    try {
      await deps.storageRemove?.(path);
    } catch (e) {
      // Najbolji pokušaj; neuspjeh se prijavljuje (siroče u Storage-u), ne guta se.
      reportFailure("category image cleanup failed", e);
    }
  };
  let res: ImageResult;
  try {
    res = await deps.confirm({ categoryId, path });
  } catch (e) {
    // Odgovor je izgubljen: server je možda već upisao putanju. Objekat se ne briše; nepovezane čisti server.
    // Ako baza već pokazuje na ovu putanju, slika je sačuvana i ne prikazuje se greška.
    const stored = await deps.readStoredImage?.(categoryId).catch(() => null);
    if (stored === path) return { ok: true, url: path };
    reportFailure("category image confirm failed", e);
    return { ok: false, error: "generic" };
  }
  if (!res.ok && isDefiniteRefusal(res.error)) await cleanup();
  return res;
}

export { IMAGE_BUCKET };
