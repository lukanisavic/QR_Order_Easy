import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

// F089: mjerenje brzine menija. Pokreće se NAD PRODUKCIJSKIM buildom (`next build` + `next start`), ne nad dev serverom.
// Namjerno nije dio CI e2e skupa (mjerenje zavisi od mašine); pokretanje: npm run build && npm run test:perf
loadEnvConfig(process.cwd());

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100";

export default defineConfig({
  testDir: "tests/perf",
  retries: 0,
  workers: 1,
  use: { baseURL, ...devices["Pixel 7"], trace: "retain-on-failure" },
  webServer: {
    command: "npx next start -p 3100",
    url: baseURL,
    timeout: 120_000,
    reuseExistingServer: false,
    env: { NEXT_PUBLIC_SITE_URL: baseURL },
  },
});
