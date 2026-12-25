"use client";
/**
 * F155 (AS-098): logo lokala sa rezervnim prikazom. Ako se slika ne učita (obrisan fajl, loša adresa),
 * logo se uklanja i ostaje naziv lokala — bez prekinute ikone.
 */
import { useCallback, useState } from "react";

export function LogoImage({ src, alt }: { src: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  // F200: slika koja pukne prije hydration-a ne javlja onError; prepoznaje se po complete bez širine.
  const checkOnMount = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth === 0) setBroken(true);
  }, []);
  if (broken) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={checkOnMount}
      src={src}
      alt={alt}
      className="mb-3 h-12 w-auto object-contain"
      data-testid="venue-logo"
      onError={() => setBroken(true)}
    />
  );
}
