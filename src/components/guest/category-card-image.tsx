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
  // F089: next/image (srcset + sizes, WebP); prve dvije kartice (iznad pregiba) se učitavaju odmah, ostale lijeno
  return (
    <Image
      src={src}
      alt=""
      width={640}
      height={288}
      sizes="(min-width: 672px) 320px, 100vw"
      priority={priority}
      className="h-36 w-full object-cover"
      data-testid="category-image"
      onError={() => setBroken(true)}
    />
  );
}
