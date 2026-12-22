import { expect, test } from "@playwright/test";

test.describe("landing shell", () => {
  test("test_AS_001_AS_023_first_screen_has_name_register_button_and_nav_links", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("QR Order Easy");
    const cta = page.getByRole("main").getByRole("link", { name: "Registruj svoj lokal" });
    await expect(cta).toBeInViewport();
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link", { name: "Prijava" })).toHaveAttribute("href", "/prijava");
    await expect(nav.getByRole("link", { name: "Registracija" })).toHaveAttribute("href", "/registracija");
  });

  test("test_AS_003_AS_004_english_switch_applies_and_survives_reload", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "sr-Latn");
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("link", { name: "Register your venue" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("link", { name: "Register your venue" })).toBeVisible();
    await page.getByRole("button", { name: "Srpski" }).click();
    await expect(page.getByRole("link", { name: "Prijava" })).toBeVisible();
  });
});
