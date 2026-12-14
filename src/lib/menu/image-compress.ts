import { IMAGE_MAX_BYTES, type ImageErrorKey } from "@/lib/menu/category-image";

export const IMAGE_MAX_SIDE = 1600;
const QUALITIES = [0.85, 0.7, 0.55];

export type CompressResult = { ok: true; blob: Blob } | { ok: false; error: ImageErrorKey };

/** Najduža strana na `max` px, uz očuvanje proporcija; nikad se ne uvećava. */
export function scaledSize(w: number, h: number, max = IMAGE_MAX_SIDE): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

/**
 * Browser: dekodira sliku, smanjuje na ~1600 px i kodira kao WebP. Ako se ne može dekodirati
 * (npr. lažna slika) vraća imageBadType, pa se ništa ne šalje.
 */
export async function compressImage(file: File): Promise<CompressResult> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { ok: false, error: "imageBadType" };
  }
  try {
    const { width, height } = scaledSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { ok: false, error: "generic" };
    ctx.drawImage(bitmap, 0, 0, width, height);
    for (const q of QUALITIES) {
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", q));
      if (!blob || blob.type !== "image/webp") return { ok: false, error: "generic" };
      if (blob.size <= IMAGE_MAX_BYTES) return { ok: true, blob };
    }
    return { ok: false, error: "imageTooLarge" };
  } finally {
    bitmap.close?.();
  }
}
