/**
 * F209 (AS-119): veličine slika menija gosta na jednom mjestu. Koriste ih meni (next/image) i zagrijavanje poslije
 * otpremanja, da se ne raziđu. Fajl namjerno nema uvoza: perf test ga izvršava i u pregledniku.
 */

/** Krug kategorije je 88 px na telefonu i do 118 px na širem ekranu (F216). */
export const CATEGORY_IMAGE_SIZES = "(min-width: 640px) 160px, 96px";
export const CATEGORY_IMAGE_QUALITY = 60;
/** `width` loga u zaglavlju: next/image iz njega pravi 1x i 2x varijantu. */
export const LOGO_IMAGE_WIDTH = 192;
export const LOGO_IMAGE_QUALITY = 75;

/** Varijante koje traže telefoni i tableti (DPR 2 i 3); tests/unit/AS-119-F209 ih poredi sa stvarnim srcset-om menija. */
const VARIANTS = {
  category: { widths: [256, 384], quality: CATEGORY_IMAGE_QUALITY },
  logo: { widths: [256, 384], quality: LOGO_IMAGE_QUALITY },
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
