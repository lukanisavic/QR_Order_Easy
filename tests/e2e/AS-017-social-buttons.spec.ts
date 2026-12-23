import { expect, test } from "@playwright/test";

// Env za e2e server je fiksiran u playwright.config.ts (webServer.env): Instagram "@qrordereasy.test", telefon "+387 61 123 456".
test.describe("social buttons", () => {
  test("test_AS_017_instagram_button_opens_platform_profile", async ({ page }) => {
    await page.goto("/");
    const a = page.getByTestId("social-instagram");
    await expect(a).toBeVisible();
    await expect(a).toHaveAttribute("href", "https://instagram.com/qrordereasy.test");
    await expect(a).toHaveAttribute("target", "_blank");
    await expect(a).toHaveAttribute("rel", /noopener/);
  });

  test("test_AS_018_whatsapp_button_opens_chat_with_platform_number", async ({ page }) => {
    await page.goto("/");
    const a = page.getByTestId("social-whatsapp");
    await expect(a).toBeVisible();
    await expect(a).toHaveAttribute("href", "https://wa.me/38761123456");
    await expect(a).toHaveAttribute("target", "_blank");
    await expect(a).toHaveAttribute("rel", /noopener/);
  });

  test("test_AS_019_viber_button_opens_chat_with_platform_number", async ({ page }) => {
    await page.goto("/");
    const a = page.getByTestId("social-viber");
    await expect(a).toBeVisible();
    await expect(a).toHaveAttribute("href", "viber://chat?number=%2B38761123456");
    await expect(a).toHaveAttribute("target", "_blank");
    await expect(a).toHaveAttribute("rel", /noopener/);
  });
});
