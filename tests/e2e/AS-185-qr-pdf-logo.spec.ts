import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { adminClient, Fixture, login, suffix, tableToken } from "../helpers/guest-e2e";
import { collectCleanup } from "../helpers/loud-cleanup";
import { pdfImages } from "../helpers/pdf-inspect";

/** Boja logoa: dovoljno posebna da se u PDF-u ne može zamijeniti ničim drugim. */
const RGB = [200, 30, 160];

/** F227: WebP logo postavljen kroz formu podešavanja mora završiti na svakoj kartici PDF-a preuzetog u pravom pregledniku. */
test("test_AS_185_downloaded_pdf_has_the_webp_logo_on_every_card", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  try {
    const vid = await fx.venue("A");
    for (let n = 1; n <= 5; n++) await tableToken(admin, vid, n); // 5 stolova = 4 kartice + 1
    const email = await fx.user("qrl", "owner", vid);
    await login(page, email);
    await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });

    await page.goto("/panel/podesavanja");
    await expect(page.getByTestId("venue-settings-form")).toBeVisible({ timeout: 30_000 });
    const webp = await page.evaluate(([r, g, b]) => {
      const c = document.createElement("canvas");
      c.width = 40;
      c.height = 24;
      const x = c.getContext("2d")!;
      x.fillStyle = `rgb(${r}, ${g}, ${b})`;
      x.fillRect(0, 0, c.width, c.height);
      return c.toDataURL("image/webp");
    }, RGB);
    expect(webp.startsWith("data:image/webp;base64,")).toBe(true);
    await page.locator("#venue-logo").setInputFiles({ name: "logo.webp", mimeType: "image/webp", buffer: Buffer.from(webp.split(",")[1], "base64") });
    await expect(page.getByTestId("logo-current")).toBeVisible({ timeout: 30_000 });
    const row = (await admin.from("venues").select("logo_url").eq("id", vid).single()).data!;
    expect(row.logo_url).toMatch(/\.webp$/); // pretvaranje u PNG za PDF se zato stvarno izvršava

    await page.goto("/panel/stolovi");
    const downloading = page.waitForEvent("download", { timeout: 60_000 });
    await page.getByTestId("qr-pdf-download").click();
    const bytes = new Uint8Array(await readFile(await (await downloading).path()));
    await expect(page.getByTestId("qr-pdf-logo-notice")).toHaveCount(0);

    const pages = (await PDFDocument.load(bytes)).getPageCount();
    expect(pages).toBe(2);
    for (const [index, cards] of [[0, 4], [1, 1]]) {
      const images = await pdfImages(bytes, index);
      expect(images, `strana ${index + 1}: jedan logo po kartici`).toHaveLength(cards);
      for (const img of images) {
        expect([img.width, img.height]).toEqual([40, 24]);
        img.center.forEach((v, i) => expect(Math.abs(v - RGB[i]), `kanal ${i}`).toBeLessThan(20));
      }
    }
  } finally {
    expect.soft(await collectCleanup(async (step) => {
      for (const v of fx.venueIds) {
        const l = await step(admin.storage.from("venue-images").list(`${v}/logo`));
        if (l.data?.length) await step(admin.storage.from("venue-images").remove(l.data.map((o) => `${v}/logo/${o.name}`)));
      }
    }), "čišćenje slika").toEqual([]);
    await fx.cleanup();
  }
});
