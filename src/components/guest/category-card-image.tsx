"use client";
/**
 * F155 (AS-099): slika kartice kategorije. Kategorija bez slike (ili sa slikom koja se ne učita)
 * nema sivu traku — kartica pokazuje samo naziv.
 */
import Image from "next/image";
import { useState } from "react";

export function CategoryCardImage({ src, priority }: { src: string | null; priority: boolean }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return null;
  // F089: next/image (srcset + sizes, WebP). F198 (AS-119): samo prva kartica (LCP) se učitava odmah i s visokim
  // prioritetom; ostale su lijene i niskog prioriteta, da na sporoj vezi ne dijele propusnost s njom.
  return (
    <Image
      src={src}
      alt=""
      width={640}
      height={288}
      // oko 3/4 stvarne širine kartice: na gustim ekranima (DPR 2,6-3) to je i dalje oko 2x, a prenos je mnogo manji
      sizes="(min-width: 672px) 234px, calc(75vw - 1.5rem)"
      quality={60}
      preload={priority}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "low"}
      className="h-36 w-full object-cover"
      data-testid="category-image"
      onError={() => setBroken(true)}
    />
  );
}
