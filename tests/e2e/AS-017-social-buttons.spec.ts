import { expect, test } from "@playwright/test";

test.describe("social buttons", () => {
  test("test_AS_017_AS_018_AS_019_landing_social_links", async ({ page }) => {
    await page.goto("/");
    const insta = page.getByTestId("social-instagram");
    if ((await insta.count()) > 0) {
      await expect(insta).toHaveAttribute("href", /instagram\.com/);
    }
    const wa = page.getByTestId("social-whatsapp");
    if ((await wa.count()) > 0) await expect(wa).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+$/);
    const vb = page.getByTestId("social-viber");
    if ((await vb.count()) > 0) await expect(vb).toHaveAttribute("href", /^viber:\/\/chat\?number=%2B\d+$/);
  });
});
