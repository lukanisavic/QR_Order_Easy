import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";

// QR kodovi stolova nose apsolutnu adresu sajta; bez nje build/start glasno pada (nema relativnih adresa u QR-u).
if (!/^https?:\/\/[^/]+/i.test((process.env.NEXT_PUBLIC_SITE_URL ?? "").trim())) {
  throw new Error("NEXT_PUBLIC_SITE_URL nije postavljen (npr. https://qr-order-easy.vercel.app). Postavi ga prije build/start.");
}

// F089: slike kategorija idu kroz next/image; dozvoljen je samo javni bucket ovog Supabase projekta.
const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return null;
  }
})();

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // F216 (AS-119): CSS ide u sam HTML. Na sporoj mobilnoj vezi poseban CSS fajl dijeli propusnost sa skriptama i slikama,
  // pa je prvo iscrtavanje menija kasnilo preko 2 s (izmjereno na produkciji). Dodato ~15 KB po stranici.
  experimental: { inlineCss: true },
  // F206 (AS-167): browser Sentry mora znati da li je preview ili produkcija
  env: { NEXT_PUBLIC_VERCEL_ENV: process.env.VERCEL_ENV ?? "" },
  images: {
    // F198/F228 (AS-119): 50 za kartice kategorija gosta (manji prenos na sporoj vezi), 75 za sve ostalo
    qualities: [50, 75],
    // F228 (AS-119): podrazumijevane širine i još 224 px, za krugove kategorija na telefonima s oštrim ekranom
    imageSizes: [32, 48, 64, 96, 128, 224, 256, 384],
    // F198 (AS-119): obrada slike prvi put košta i do sekunde. Otpremljene slike imaju jedinstvene putanje (UUID), pa se
    // obrađene čuvaju 31 dan umjesto podrazumijevanih 4 sata (mali lokal bi inače stalno imao "hladne" slike).
    minimumCacheTTL: 2678400,
    remotePatterns: supabaseHost
      ? [{ protocol: supabaseHost === "127.0.0.1" || supabaseHost === "localhost" ? "http" : "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/venue-images/**" }]
      : [],
    // lokalni Supabase (CI) je na 127.0.0.1: next/image inače odbija privatne adrese
    dangerouslyAllowLocalIP: supabaseHost === "127.0.0.1" || supabaseHost === "localhost",
  },
  // Slike se NE šalju kroz Server Action (Vercel odbija tijelo >4,5 MB): browser ih smanjuje i šalje pravo u Supabase Storage (F138).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Bez SENTRY_AUTH_TOKEN nema slanja source mapa i build ne pada.
export default withSentryConfig(withNextIntl(nextConfig), {
  silent: true,
  telemetry: false,
  sourcemaps: { disable: !process.env.SENTRY_AUTH_TOKEN },
});
