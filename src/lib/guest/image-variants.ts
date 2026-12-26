/**
 * F209 (AS-119): veličine slika menija gosta na jednom mjestu. Koriste ih meni (next/image) i zagrijavanje poslije
 * otpremanja, da se ne raziđu. Fajl namjerno nema uvoza: perf test ga izvršava i u pregledniku.
 */

/**
 * Krug kategorije je 88 px na telefonu i do 118 px na širem ekranu (F216). F228: `sizes` je namjerno nešto manji od kruga,
 * da telefoni s DPR 2–3 uzmu varijantu od 224 px (2,55 px po CSS pikselu) umjesto 384 px: devet detaljnih slika na
 * DPR 3 je sa 384 px trajalo ~4 s na sporoj mobilnoj vezi.
 */
export const CATEGORY_IMAGE_SIZES = "(min-width: 640px) 128px, 72px";
export const CATEGORY_IMAGE_QUALITY = 50;
/** `width` loga u zaglavlju: next/image iz njega pravi 1x i 2x varijantu. */
export const LOGO_IMAGE_WIDTH = 192;
export const LOGO_IMAGE_QUALITY = 75;

/** Varijante koje traže telefoni i tableti (DPR 2 i 3); tests/unit/AS-119-F209 ih poredi sa stvarnim srcset-om menija. */
const VARIANTS = {
  // telefoni DPR 2–3: 224; DPR 3,5 i tableti DPR 2: 256; tableti DPR 3: 384
  category: { widths: [224, 256, 384], quality: CATEGORY_IMAGE_QUALITY },
  logo: { widths: [224, 384], quality: LOGO_IMAGE_QUALITY },
} as const;

export type GuestImageKind = keyof typeof VARIANTS;

/** Iste adrese koje pravi next/image za otpremljenu (apsolutnu) sliku. */
export function guestImageUrls(kind: GuestImageKind, src: string): string[] {
  const { widths, quality } = VARIANTS[kind];
  return widths.map((w) => `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=${quality}`);
}

/**
 * Zatraži varijante jednom, da ih optimizator obradi prije prvog gosta. `Image` (ne `fetch`) šalje isti Accept kao meni,
 * pa se dobija isti format u kešu. Nikad ne baca i ne odbija; pozivalac ga ne čeka.
 */
export function warmGuestImage(
  kind: GuestImageKind,
  src: string | null,
  createImage: () => HTMLImageElement = () => new Image(),
): Promise<void> {
  try {
    if (!src) return Promise.resolve();
    const requests = guestImageUrls(kind, src).map(
      (url) =>
        new Promise<void>((done) => {
          const img = createImage();
          img.onload = img.onerror = () => done();
          img.src = url;
        }).catch(() => {}),
    );
    return Promise.all(requests).then(() => {});
  } catch {
    return Promise.resolve();
  }
}
