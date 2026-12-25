import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

// Radnici testova nasljeđuju .env (SUPABASE_SECRET_KEY); bez ovoga se specifikacije koje same ne učitaju .env tiho preskaču
loadEnvConfig(process.cwd());

const GUEST_SPECS = /(guest|AS-172).*\.spec\.ts$/;

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  // F193: briše redove ograničenja prijave/registracije koje su e2e testovi ostavili (ključevi test-* / test.*)
  globalTeardown: "./tests/helpers/e2e-global-teardown.ts",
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
    // CI testira produkcijski režim (next build + next start); lokalno ostaje dev server
    command: process.env.CI ? "npm run build && npm run start" : "npm run dev",
    timeout: process.env.CI ? 600_000 : 120_000,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    // Fiksne testne vrijednosti (nisu tajne) da AS-017/018/194 e2e tvrdo provjeri dugmad; nadjačavaju .env
    env: { NEXT_PUBLIC_INSTAGRAM_URL: "@qrordereasy.test", NEXT_PUBLIC_CONTACT_PHONE: "+387 61 123 456", NEXT_PUBLIC_CONTACT_EMAIL: "kontakt@qrordereasy.test",
      // F183: e2e pravog slanja kontakt forme ne smije slati pravi email: prazne vrijednosti nadjačavaju .env (dotenv ne prepisuje postojeće)
      RESEND_API_KEY: "",
      CONTACT_TO_EMAIL: "",
      CONTACT_FROM_EMAIL: "",
    },
  },
});
