import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

// Radnici testova nasljeđuju .env (SUPABASE_SECRET_KEY); bez ovoga se specifikacije koje same ne učitaju .env tiho preskaču
loadEnvConfig(process.cwd());

const GUEST_SPECS = /(guest|AS-172).*\.spec\.ts$/;

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  retries: process.env.CI ? 1 : 0,
  use: { baseURL },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    // Mobilni prikaz (F154): samo specifikacije stranice gosta /m/<token> (naziv fajla sadrži "guest")
    { name: "pixel-7", use: { ...devices["Pixel 7"] }, testMatch: GUEST_SPECS },
    // Safari/WebKit (AS-067): canvas ne enkodira WebP, upload mora pasti na JPEG
    { name: "desktop-safari", use: { ...devices["Desktop Safari"] }, testMatch: /AS-067\.spec\.ts/ },
    { name: "iphone", use: { ...devices["iPhone 14"] }, testMatch: /AS-067\.spec\.ts/ },
  ],
  webServer: {
    command: "npm run dev",
    timeout: 120_000,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
