import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

// F089: mjerenje brzine menija. Pokreće se NAD PRODUKCIJSKIM buildom (`next build` + `next start`), ne nad dev serverom.
// F198: config sam pravi build (nikad se ne mjeri zastarjeli .next). Nije dio CI e2e skupa (mjerenje zavisi od mašine);
// pokretanje: npm run test:perf, ili noćni/ručni posao .github/workflows/perf.yml (lokalni Supabase, bez tajni).
loadEnvConfig(process.cwd());

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "tests/perf",
  retries: 0,
  workers: 1,
  use: { baseURL, ...devices["Pixel 7"], trace: "retain-on-failure" },
  // F198: s PLAYWRIGHT_BASE_URL se ista mjerenja rade nad već postavljenom adresom (npr. produkcijom), bez lokalnog servera
  webServer: process.env.PLAYWRIGHT_BASE_URL ? undefined : {
    command: "npm run build && npx next start -p 3100",
    url: baseURL,
    timeout: 600_000,
    reuseExistingServer: false,
    env: { NEXT_PUBLIC_SITE_URL: baseURL },
  },
});
