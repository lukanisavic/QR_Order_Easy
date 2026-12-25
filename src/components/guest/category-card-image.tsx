"use client";
/**
 * F155 (AS-099): slika kartice kategorije. Kategorija bez slike (ili sa slikom koja se ne učita)
 * nema sivu traku — kartica pokazuje samo naziv.
 */
import Image from "next/image";
import { useCallback } from "react";

type Props = {
  /** null: kategorija bez slike ili sa slikom koja se nije učitala. */
  src: string | null;
  priority: boolean;
  deferred?: boolean;
  onBroken: (src: string) => void;
  onLoaded: (src: string) => void;
};

export function CategoryCardImage({ src, priority, deferred = false, onBroken, onLoaded }: Props) {
  // F203: slika koja pukne prije hydration-a prepoznaje se po complete bez širine (kao logo, F200)
  const checkOnMount = useCallback(
    (img: HTMLImageElement | null) => {
      if (src && img && img.complete && img.naturalWidth === 0) onBroken(src);
    },
    [src, onBroken],
  );
  if (!src) return null;
  // F198: prazno mjesto iste visine dok se ne učita stranica (bez pomjeranja rasporeda)
  if (deferred) return <div className="h-36 w-full bg-muted" data-testid="category-image-pending" aria-hidden="true" />;
  // F089: next/image (srcset + sizes, WebP). F198 (AS-119): samo prva kartica sa slikom (LCP) se učitava odmah i s visokim
  // prioritetom; ostale su lijene i niskog prioriteta, da na sporoj vezi ne dijele propusnost s njom.
  return (
    <Image
      ref={checkOnMount}
      src={src}
      alt=""
      width={640}
      height={288}
      // manje od stvarne širine kartice: na gustim ekranima (DPR 2,6-3) to je i dalje oko 1,7x, a prenos je mnogo manji
      sizes="(min-width: 672px) 234px, 58vw"
      quality={60}
      preload={priority}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "low"}
      className="h-36 w-full object-cover"
      data-testid="category-image"
      onLoad={() => onLoaded(src)}
      onError={() => onBroken(src)}
    />
  );
}
