"use client";
/**
 * F155 (AS-098): logo lokala sa rezervnim prikazom. Ako se slika ne učita (obrisan fajl, loša adresa),
 * umjesto njega ide zamjenski znak — bez prekinute ikone.
 */
import Image from "next/image";
import { useCallback, useState } from "react";
import { GuestMark } from "@/components/guest/mark";
import { LOGO_IMAGE_QUALITY, LOGO_IMAGE_WIDTH } from "@/lib/guest/image-variants";

export function LogoImage({ src, alt }: { src: string; alt: string }) {
  const [broken, setBroken] = useState(false);
  // F200: slika koja pukne prije hydration-a ne javlja onError; prepoznaje se po complete bez širine.
  const checkOnMount = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth === 0) setBroken(true);
  }, []);
  if (broken) return <GuestMark />;
  return (
    // F203 (AS-119): smanjen kroz optimizator (prikazuje se 58 px visok, a original ima i do 1600 px) i niskog prioriteta,
    // da na sporoj vezi ne oduzima propusnost slici prve kartice. width={192}: srcset od 256 i 384 px.
    <Image
      ref={checkOnMount}
      src={src}
      alt={alt}
      width={LOGO_IMAGE_WIDTH}
      height={58}
      quality={LOGO_IMAGE_QUALITY}
      loading="eager"
      fetchPriority="low"
      className="h-[58px] w-auto max-w-[min(240px,100%)] shrink-0 object-contain"
      data-testid="venue-logo"
      onError={() => setBroken(true)}
    />
  );
}
