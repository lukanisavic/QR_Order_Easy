"use client";
/**
 * F155 (AS-098): logo lokala sa rezervnim prikazom. Ako se slika ne učita (obrisan fajl, loša adresa),
 * logo se uklanja i ostaje naziv lokala — bez prekinute ikone.
 */
import { useState } from "react";

export function LogoImage({ src, alt }: { src: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className="mb-3 h-12 w-auto object-contain"
      data-testid="venue-logo"
      onError={() => setBroken(true)}
    />
  );
}
