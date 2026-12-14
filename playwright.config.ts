import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  retries: process.env.CI ? 1 : 0,
  use: { baseURL },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "pixel-7", use: { ...devices["Pixel 7"] } },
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
