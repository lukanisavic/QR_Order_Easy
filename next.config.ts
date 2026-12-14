import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";

// QR kodovi stolova nose apsolutnu adresu sajta; bez nje build/start glasno pada (nema relativnih adresa u QR-u).
if (!/^https?:\/\/[^/]+/i.test((process.env.NEXT_PUBLIC_SITE_URL ?? "").trim())) {
  throw new Error("NEXT_PUBLIC_SITE_URL nije postavljen (npr. https://qr-order-easy.vercel.app). Postavi ga prije build/start.");
}

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Upload slike kategorije do 5 MB (IMAGE_MAX_BYTES); zadano je 1 MB. Malo iznad 5 MB zbog multipart zaglavlja.
  // Server i dalje odbija >5 MB srpskom porukom (imageTooLarge).
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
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
