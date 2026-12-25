import { expect, test } from "@playwright/test";

function parse(rgb: string): [number, number, number] {
  const m = rgb.match(/[\d.]+/g)!.map(Number);
  return [m[0], m[1], m[2]];
}

// AS-020 (tamna početna) je povučen odlukom korisnika; zamjenjuje ga AS-191.
test.describe("AS-191 landing renders light with navy sections and orange primary", () => {
  test("test_AS_191_page_is_light_gray_and_story_and_pricing_are_navy", async ({ page }) => {
    await page.goto("/");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(parse(bg)).toEqual([239, 241, 245]);
    for (const section of [page.getByTestId("venue-story"), page.getByRole("region", { name: "Cijena" })]) {
      await expect(section).toHaveCSS("background-color", "rgb(14, 23, 38)");
    }
  });

  test("test_AS_191_primary_button_is_orange", async ({ page }) => {
    await page.goto("/");
    const bg = await page
      .getByRole("link", { name: "Registruj svoj lokal" })
      .first()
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
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Skeniraj.");
  });
});
