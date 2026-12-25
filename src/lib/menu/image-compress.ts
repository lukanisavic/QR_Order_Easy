import { IMAGE_MAX_BYTES, IMAGE_TYPES, type ImageErrorKey } from "@/lib/menu/category-image";

export const IMAGE_MAX_SIDE = 1600;
const QUALITIES = [0.85, 0.7, 0.55];

export type CompressResult = { ok: true; blob: Blob } | { ok: false; error: ImageErrorKey };

export type CompressOptions = {
  /** Najmanji odnos širina/visina rezultata: viša slika se centralno isiječe po visini (širina se nikad ne siječe). */
  minAspect?: number;
};

/** Visina poslije centralnog isijecanja na `minAspect`; šire slike ostaju cijele. */
export function croppedHeight(width: number, height: number, minAspect?: number): number {
  return minAspect ? Math.min(height, Math.max(1, Math.round(width / minAspect))) : height;
}

/** Najduža strana na `max` px, uz očuvanje proporcija; nikad se ne uvećava. */
export function scaledSize(w: number, h: number, max = IMAGE_MAX_SIDE): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

function allowedOriginal(file: File): boolean {
  return (IMAGE_TYPES as readonly string[]).includes(file.type) && file.size > 0 && file.size <= IMAGE_MAX_BYTES;
}

function encode(canvas: HTMLCanvasElement, type: string, q: number): Promise<Blob | null> {
  return new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));
}

/**
 * Browser: dekodira sliku, smanjuje na ~1600 px i kodira kao WebP. Safari/WebKit ne zna WebP iz
 * canvasa (vraća PNG), pa se tada koristi JPEG. Stvarni tip bloba određuje ekstenziju putanje.
 * Ako kompresija ne uspije a original je dozvoljenog tipa i do 5 MB, šalje se original.
 * Ako se ne može dekodirati (npr. lažna slika) vraća imageBadType, pa se ništa ne šalje.
 * F201: `minAspect` (samo slike kategorija) siječe višak visine poslije smanjivanja, pa je vidljivi dio iste rezolucije kao prije.
 */
export async function compressImage(file: File, options: CompressOptions = {}): Promise<CompressResult> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { ok: false, error: "imageBadType" };
  }
  const fallback = (error: ImageErrorKey): CompressResult => (allowedOriginal(file) ? { ok: true, blob: file } : { ok: false, error });
  try {
    const { width, height } = scaledSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    const outHeight = croppedHeight(width, height, options.minAspect);
    canvas.width = width;
    canvas.height = outHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return fallback("generic");
    ctx.drawImage(bitmap, 0, Math.ceil((outHeight - height) / 2), width, height);
    let type = "image/webp";
    let tooLarge = false;
    for (const q of QUALITIES) {
      let blob = await encode(canvas, type, q);
      if (blob && type === "image/webp" && blob.type !== "image/webp") {
        // Safari: WebP nije podržan, canvas je vratio PNG; pređi na JPEG.
        type = "image/jpeg";
        blob = await encode(canvas, type, q);
      }
      if (!blob || blob.type !== type) return fallback("generic");
      if (blob.size <= IMAGE_MAX_BYTES) return { ok: true, blob };
      tooLarge = true;
    }
    return fallback(tooLarge ? "imageTooLarge" : "generic");
  } finally {
    bitmap.close?.();
  }
}
