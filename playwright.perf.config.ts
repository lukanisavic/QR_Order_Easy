import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

// F089: mjerenje brzine menija. Pokreće se NAD PRODUKCIJSKIM buildom (`next build` + `next start`), ne nad dev serverom.
// F198: config sam pravi build (nikad se ne mjeri zastarjeli .next). Nije dio CI e2e skupa (mjerenje zavisi od mašine);
// pokretanje: npm run test:perf, ili noćni/ručni posao .github/workflows/perf.yml (lokalni Supabase, bez tajni).
loadEnvConfig(process.cwd());

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "https://localhost:3100";

// F230: uz lokalni Supabase aplikacija ide na bazu kroz posrednika koji može usporiti prvi upit (db-delay-proxy.mjs).
// Radni procesi ponovo učitavaju config s već zamijenjenom adresom, pa se prava pamti posebno.
const database = process.env.PERF_DB_UPSTREAM ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const delayedDatabase = !process.env.PLAYWRIGHT_BASE_URL && /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(database);
if (delayedDatabase) {
  process.env.PERF_DB_UPSTREAM = database;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:3102";
}

export default defineConfig({
  testDir: "tests/perf",
  retries: 0,
  workers: 1,
  // samopotpisani sertifikat lokalnog HTTP/2 posrednika (tests/perf/h2-proxy.mjs)
  use: { baseURL, ...devices["Pixel 7"], trace: "retain-on-failure", ignoreHTTPSErrors: !process.env.PLAYWRIGHT_BASE_URL },
  // F198: s PLAYWRIGHT_BASE_URL se ista mjerenja rade nad već postavljenom adresom (npr. produkcijom), bez lokalnog servera
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : [
        {
          command: "npm run build && npx next start -p 3101",
          url: "http://localhost:3101",
          timeout: 600_000,
          reuseExistingServer: false,
          env: { NEXT_PUBLIC_SITE_URL: baseURL },
        },
        // HTTP/2 kao na produkciji (inače lijene slike čekaju u redu i mjerenje je preblago)
        { command: "node tests/perf/h2-proxy.mjs 3100 3101", url: baseURL, ignoreHTTPSErrors: true, timeout: 60_000, reuseExistingServer: false },
        ...(delayedDatabase
          ? [{ command: `node tests/perf/db-delay-proxy.mjs 3102 ${database}`, url: "http://127.0.0.1:3102/__delay", timeout: 60_000, reuseExistingServer: false }]
          : []),
      ],
});
