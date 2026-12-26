/**
 * F201 (AS-119): uspravna fotografija se pri otpremanju (vlasnik i superadmin) stvarno isiječe na kvadrat u pravom
 * pregledniku, pa gost preuzima manje bajtova; tuđa kategorija ostaje netaknuta.
 */
import { expect, test, type Page } from "@playwright/test";
import { adminClient, Fixture, login, openGuest, suffix, tableToken } from "../helpers/guest-e2e";
import { collectCleanup } from "../helpers/loud-cleanup";

/** Uspravna "fotografija" 1200x1800 napravljena u pregledniku (PNG). */
async function portraitPng(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 1800;
    const g = c.getContext("2d")!;
    ["#b00", "#0a0", "#00b"].forEach((color, i) => {
      g.fillStyle = color;
      g.fillRect(0, i * 600, 1200, 600);
    });
    return c.toDataURL("image/png");
  });
  return Buffer.from(url.split(",")[1], "base64");
}

test.describe("F201 isijecanje slike kategorije", () => {
  test("test_AS_119_owner_and_superadmin_portrait_uploads_are_stored_cropped_square", async ({ page }, info) => {
    test.setTimeout(240_000);
    const admin = adminClient();
    const fx = new Fixture(admin, suffix(info));
    try {
      const venueId = await fx.venue("crop");
      const otherId = await fx.venue("crop-other");
      const mk = async (venue: string, name: string, position: number) =>
        (await admin.from("categories").insert({ venue_id: venue, name, position }).select("id").single()).data!.id as string;
      const ownerCat = await mk(venueId, "Vlasnikova", 1);
      const adminCat = await mk(venueId, "Adminova", 2);
      const otherCat = await mk(otherId, "Tuđa", 1);
      await admin.from("products").insert([ownerCat, adminCat].map((category_id) => ({ venue_id: venueId, category_id, name: "Kafa", price: 1.5 })));
      const owner = await fx.user("own", "owner", venueId);
      const superadmin = await fx.user("sa", "superadmin", null);

      const upload = async (categoryId: string, name: string) => {
        await page.getByRole("button", { name: `Slika kategorije ${name}` }).click();
        await page.getByTestId("category-image-input").setInputFiles({ name: "telefon.png", mimeType: "image/png", buffer: await portraitPng(page) });
        await expect(page.getByTestId("category-image-preview")).toBeVisible();
        await page.getByRole("button", { name: "Sačuvaj sliku" }).click();
        await expect.poll(async () => (await admin.from("categories").select("image_url").eq("id", categoryId).single()).data!.image_url, { timeout: 60_000 }).not.toBeNull();
        const stored = (await admin.from("categories").select("image_url").eq("id", categoryId).single()).data!.image_url as string;
        // stvarne dimenzije otpremljenog objekta: 1200x1800 -> 1067x1600 -> 1067x1067
        const size = await page.evaluate(async (url) => {
          const b = await createImageBitmap(await (await fetch(url)).blob());
          return [b.width, b.height];
        }, `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/venue-images/${stored}`);
        expect(size).toEqual([1067, 1067]);
      };

      await login(page, owner);
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/panel/kategorije");
      await upload(ownerCat, "Vlasnikova");

      await page.context().clearCookies();
      await login(page, superadmin);
      await expect(page).toHaveURL(/\/admin/, { timeout: 30_000 });
      await page.goto(`/admin/lokali/${venueId}/meni`);
      await upload(adminCat, "Adminova");
      await expect(page.getByTestId("category-image")).toHaveCount(2);
      await info.attach("superadmin-slicice", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });

      await page.context().clearCookies();
      await openGuest(page, await tableToken(admin, venueId));
      const card = page.getByTestId("category-image").first();
      await expect.poll(() => card.evaluate((el) => (el as HTMLImageElement).naturalWidth), { timeout: 30_000 }).toBeGreaterThan(0);
      expect(await card.evaluate((el) => (el as HTMLImageElement).naturalWidth === (el as HTMLImageElement).naturalHeight)).toBe(true);
      await info.attach("gost-kartice", { body: await page.screenshot(), contentType: "image/png" });

      // nuspojava: kategorija drugog lokala nije dirana
      expect((await admin.from("categories").select("image_url").eq("id", otherCat).single()).data!.image_url).toBeNull();
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const v of fx.venueIds) {
          const l = await step(admin.storage.from("venue-images").list(`${v}/categories`));
          if (l.data?.length) await step(admin.storage.from("venue-images").remove(l.data.map((o) => `${v}/categories/${o.name}`)));
        }
        await fx.cleanup();
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
