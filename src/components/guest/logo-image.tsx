"use client";
/**
 * F155 (AS-098): logo lokala sa rezervnim prikazom. Ako se slika ne učita (obrisan fajl, loša adresa),
 * logo se uklanja i ostaje naziv lokala — bez prekinute ikone.
 */
import Image from "next/image";
import { useCallback, useState } from "react";

export function LogoImage({ src, alt }: { src: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  // F200: slika koja pukne prije hydration-a ne javlja onError; prepoznaje se po complete bez širine.
  const checkOnMount = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth === 0) setBroken(true);
  }, []);
  if (broken) return null;
  return (
    // F203 (AS-119): smanjen kroz optimizator (prikazuje se 48 px visok, a original ima i do 1600 px) i niskog prioriteta,
    // da na sporoj vezi ne oduzima propusnost slici prve kartice. width={192}: srcset od 256 i 384 px.
    <Image
      ref={checkOnMount}
      src={src}
      alt={alt}
      width={192}
      height={48}
      loading="eager"
      fetchPriority="low"
      className="mb-3 h-12 w-auto object-contain"
      data-testid="venue-logo"
      onError={() => setBroken(true)}
    />
  );
}
