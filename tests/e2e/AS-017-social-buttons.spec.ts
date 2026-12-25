import { expect, test } from "@playwright/test";

// Env za e2e server je fiksiran u playwright.config.ts (webServer.env): Instagram "@qrordereasy.test", telefon "+387 61 123 456", mejl "kontakt@qrordereasy.test".
// AS-019 (Viber) je povučen odlukom korisnika; zamjenjuje ga AS-194.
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

  test("test_AS_194_contact_has_exactly_four_icons_and_no_viber", async ({ page }) => {
    await page.goto("/");
    const section = page.getByRole("region", { name: "Kontakt" });
    const icons = section.getByRole("list", { name: "Kontakt ikonice" }).getByRole("link");
    await expect(icons).toHaveCount(4);
    await expect(section.getByRole("link", { name: "Pošalji mejl" })).toHaveAttribute("href", "mailto:kontakt@qrordereasy.test");
    await expect(section.getByRole("link", { name: "Pozovi" })).toHaveAttribute("href", "tel:+38761123456");
    await expect(page.locator('a[href^="viber:"]')).toHaveCount(0);
    for (const a of await icons.all()) {
      const box = (await a.boundingBox())!;
      expect([Math.round(box.width), Math.round(box.height)]).toEqual([60, 60]);
    }
  });
});
