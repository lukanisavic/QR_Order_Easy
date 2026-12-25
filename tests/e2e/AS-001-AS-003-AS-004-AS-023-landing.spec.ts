import { expect, test } from "@playwright/test";

test.describe("landing shell", () => {
  test("test_AS_001_AS_023_first_screen_has_name_register_button_and_nav_links", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("banner").getByRole("img", { name: "QR Order Easy" })).toBeInViewport();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Skeniraj. Izaberi. Poruči.");
    const cta = page.getByRole("region", { name: "Skeniraj. Izaberi. Poruči." }).getByRole("link", { name: "Registruj svoj lokal" });
    await expect(cta).toBeInViewport();
    const nav = page.getByRole("navigation");
    await expect(nav.getByRole("link", { name: "Prijava" })).toHaveAttribute("href", "/prijava");
    await expect(nav.getByRole("link", { name: "Registracija" })).toHaveAttribute("href", "/registracija");
  });

  test("test_AS_003_AS_004_english_switch_applies_and_survives_reload", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "sr-Latn");
    await page.getByRole("button", { name: "Switch to English" }).click();
    await expect(page.getByRole("link", { name: "Register your venue" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();
    // jedan tekst iz SVAKE sekcije mora biti preveden (engleski tekst; srpski se ne smije vidjeti)
    for (const [region, text] of [
      ["How it works", "Staff receive the order"],
      ["What you get", "Live orders"],
      ["Pricing", "First 30 days free"],
      ["Frequently asked questions", "What is QR Order Easy?"],
      ["Contact", "Send us a message and we will get back to you."],
      ["Does not replace your cash register", "does not replace your cash register"],
    ] as const) {
      const section = page.getByRole("region", { name: region });
      await expect(section, region).toBeAttached();
      await expect(section, region).toContainText(text);
    }
    await expect(page.getByRole("region", { name: "Kako funkcioniše" })).toHaveCount(0);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("link", { name: "Register your venue" }).first()).toBeVisible();
    await page.getByRole("button", { name: "Prebaci na srpski" }).click();
    await expect(page.getByRole("link", { name: "Prijava" })).toBeVisible();
  });
});
