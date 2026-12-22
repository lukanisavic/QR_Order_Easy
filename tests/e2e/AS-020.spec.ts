import { expect, test } from "@playwright/test";

function parse(rgb: string): [number, number, number] {
  const m = rgb.match(/[\d.]+/g)!.map(Number);
  return [m[0], m[1], m[2]];
}

test.describe("AS-020 landing renders dark with orange primary", () => {
  test("test_AS_020_body_background_is_dark", async ({ page }) => {
    await page.goto("/");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const [r, g, b] = parse(bg).map((v) => v / 255);
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    expect(lum).toBeLessThan(0.1);
  });

  test("test_AS_020_primary_button_is_orange", async ({ page }) => {
    await page.goto("/");
    const bg = await page
      .getByRole("link", { name: "Registruj svoj lokal" })
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    const [r, g, b] = parse(bg).map((v) => v / 255);
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
    }
    h = (h * 60 + 360) % 360;
    const l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    expect(h).toBeGreaterThanOrEqual(20);
    expect(h).toBeLessThanOrEqual(40);
    expect(s).toBeGreaterThan(0.6);
  });

  test("test_AS_002_html_lang_is_serbian_latin_without_cookie", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "sr-Latn");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("QR Order Easy");
  });
});
