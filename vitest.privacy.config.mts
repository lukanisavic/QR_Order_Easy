import { defineConfig } from "vitest/config";

// F202 (AS-167): produkcijski build sa lažnim backendom i lažnim Sentry-jem. Odvojeno od `npm test` (traje minutama i piše u .next).
export default defineConfig({
  test: {
    include: ["tests/privacy/**/*.test.ts"],
    environment: "node",
    testTimeout: 120_000,
    hookTimeout: 420_000,
  },
});
