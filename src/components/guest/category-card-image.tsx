/**
 * F155 (AS-099): okrugla slika kategorije. Kategorija bez slike (ili sa slikom koja se ne učita)
 * nema praznu rupu: pozivalac tada prikazuje ikonicu (`fallback`).
 */
import Image from "next/image";
import { useCallback, type ReactNode } from "react";
import { CATEGORY_IMAGE_QUALITY, CATEGORY_IMAGE_SIZES } from "@/lib/guest/image-variants";

// F216 (AS-119): na telefonu do DPR 2,6 preglednik uzima varijantu od 256 px (oko 10 KB po slici, devet ih stane na ekran),
// a na 3x od 384 px; položene slike imaju dovoljno visine.
export { CATEGORY_IMAGE_SIZES };

type Props = {
  /** null: kategorija bez slike ili sa slikom koja se nije učitala. */
  src: string | null;
  priority: boolean;
  /** Krug je na prvom ekranu: učitava se odmah, ne lijeno. */
  firstScreen?: boolean;
  deferred?: boolean;
  fallback: ReactNode;
  onBroken: (src: string) => void;
  onLoaded: (src: string) => void;
};

export function CategoryCardImage({ src, priority, firstScreen = false, deferred = false, fallback, onBroken, onLoaded }: Props) {
  // F203: slika koja pukne prije hydration-a prepoznaje se po complete bez širine (kao logo, F200)
  const checkOnMount = useCallback(
    (img: HTMLImageElement | null) => {
      if (src && img && img.complete && img.naturalWidth === 0) onBroken(src);
    },
    [src, onBroken],
  );
  if (!src) return fallback;
  // F198: prazan krug iste veličine dok se ne učita stranica (bez pomjeranja rasporeda)
  if (deferred) return <span className="block size-full rounded-full bg-muted" data-testid="category-image-pending" aria-hidden="true" />;
  // F089: next/image (srcset + sizes, WebP). F198 (AS-119): prva kategorija sa slikom ima visok prioritet (i preload);
  // ostale sa prvog ekrana idu odmah bez njega, a one ispod su lijene i niskog prioriteta.
  return (
    <Image
      ref={checkOnMount}
      src={src}
      alt=""
      width={128}
      height={128}
      sizes={CATEGORY_IMAGE_SIZES}
      quality={CATEGORY_IMAGE_QUALITY}
      preload={priority}
      loading={priority || firstScreen ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : firstScreen ? "auto" : "low"}
      className="size-full rounded-full object-cover"
      data-testid="category-image"
      onLoad={() => onLoaded(src)}
      onError={() => onBroken(src)}
    />
  );
}
