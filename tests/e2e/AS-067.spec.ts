import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { PNG as PngLib } from "pngjs";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";
import { adminClient, Fixture, login, suffix } from "../helpers/guest-e2e";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

// 1x1 PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

// Stvarna PNG slika sa šumom (ne kompresuje se), ciljane veličine u bajtima.
function noisePng(targetBytes: number): Buffer {
  const side = Math.ceil(Math.sqrt(targetBytes / 4));
  const png = new PngLib({ width: side, height: side });
  let x = 123456789;
  for (let i = 0; i < png.data.length; i++) {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5; // xorshift
    png.data[i] = x & 255;
  }
  return PngLib.sync.write(png, { colorType: 6, deflateLevel: 0 });
}

test.describe("F030 upload slike kategorije", () => {
  test("test_AS_067_AS_069_owner_uploads_image_and_bad_files_are_rejected", async ({ page }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const userIds: string[] = [];
    const venueIds: string[] = [];
    try {
      const mkV = async (n: string) => {
        const r = await admin.from("venues").insert({ name: n, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
        venueIds.push(r.data!.id as string);
        return r.data!.id as string;
      };
      const vid = await mkV(`test-e2e-f30 Lokal ${sfx}`);
      const otherId = await mkV(`test-e2e-f30 Drugi ${sfx}`);
      const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
      const otherCat = (await admin.from("categories").insert({ venue_id: otherId, name: "Tuđa", position: 1 }).select("id").single()).data!.id as string;
      const email = `test-e2e-f30-own-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e30.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/panel/kategorije");

      const open = async () => {
        await page.getByRole("button", { name: "Slika kategorije Pića" }).click();
        return page.getByTestId("category-image-input");
      };
      // AS-069: nepodržan format
      const input = await open();
      await input.setInputFiles({ name: "a.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
      await expect(page.getByTestId("category-image-error")).toContainText("Dozvoljeni formati su JPG, PNG i WebP.");
      // AS-069: veća od 5 MB
      await input.setInputFiles({ name: "big.png", mimeType: "image/png", buffer: Buffer.alloc(Math.floor(5.1 * 1024 * 1024)) });
      await expect(page.getByTestId("category-image-error")).toContainText("Slika je veća od 5 MB.");
      expect((await admin.from("categories").select("image_url").eq("id", cat).single()).data!.image_url).toBeNull();

      // AS-067: ~4,9 MB uspijeva, a zahtjevi ka Next.js serveru pri uploadu su < 1 MB (slika ide pravo u Storage)
      const bigOk = noisePng(4.9 * 1024 * 1024);
      expect(bigOk.length).toBeGreaterThan(4.5 * 1024 * 1024);
      expect(bigOk.length).toBeLessThan(5 * 1024 * 1024);
      const appPosts: number[] = [];
      const appOrigin = new URL(page.url()).origin;
      page.on("request", (r) => {
        if (r.method() === "POST" && r.url().startsWith(appOrigin)) appPosts.push((r.postDataBuffer() ?? Buffer.alloc(0)).length);
      });
      let storagePosts = 0;
      page.on("request", (r) => {
        if (r.method() === "POST" && r.url().includes("/storage/v1/object/venue-images/")) storagePosts++;
      });
      await input.setInputFiles({ name: "ok-big.png", mimeType: "image/png", buffer: bigOk });
      await expect(page.getByTestId("category-image-preview")).toBeVisible();
      await page.getByRole("button", { name: "Sačuvaj sliku" }).click();
      await expect(page.getByTestId("category-image")).toBeVisible({ timeout: 60_000 });
      expect(storagePosts).toBe(1);
      expect(appPosts.length).toBeGreaterThan(0);
      expect(Math.max(...appPosts)).toBeLessThan(1024 * 1024);
      const bigPath = (await admin.from("categories").select("image_url").eq("id", cat).single()).data!.image_url as string;
      expect(bigPath.startsWith(`${vid}/categories/${cat}-`)).toBe(true);
      expect(bigPath).toMatch(/\.(webp|jpg)$/);
      const bigUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/venue-images/${bigPath}`;
      const bigRes = await page.request.get(bigUrl);
      expect(bigRes.status()).toBe(200);
      expect(bigRes.headers()["content-type"]).toMatch(/^image\//);
      // ne-slika sa tipom slike: preglednik je ne može dekodirati, srpska poruka, ništa se ne šalje
      await page.getByRole("button", { name: "Slika kategorije Pića" }).click();
      await input.setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("ovo nije slika") });
      await page.getByRole("button", { name: "Sačuvaj sliku" }).click();
      await expect(page.getByTestId("category-image-error")).toContainText("Dozvoljeni formati su JPG, PNG i WebP.");
      await page.keyboard.press("Escape");
      // AS-067: validan PNG, pregled, snimanje
      await page.getByRole("button", { name: "Slika kategorije Pića" }).click();
      await input.setInputFiles({ name: "ok.png", mimeType: "image/png", buffer: PNG });
      await expect(page.getByTestId("category-image-preview")).toBeVisible();
      await page.getByRole("button", { name: "Sačuvaj sliku" }).click();
      await expect(page.getByTestId("category-image")).toBeVisible({ timeout: 30_000 });
      const path = (await admin.from("categories").select("image_url").eq("id", cat).single()).data!.image_url as string;
      expect(path.startsWith(`${vid}/categories/${cat}-`)).toBe(true);
      const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/venue-images/${path}`;
      const res = await page.request.get(url);
      expect(res.status()).toBe(200);
      // nuspojava: tuđa kategorija netaknuta
      expect((await admin.from("categories").select("image_url").eq("id", otherCat).single()).data!.image_url).toBeNull();
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const v of venueIds) {
          const l = await step(admin.storage.from("venue-images").list(`${v}/categories`));
          if (l.data?.length) await step(admin.storage.from("venue-images").remove(l.data.map((o) => `${v}/categories/${o.name}`)));
        }
        for (const id of venueIds) await step(admin.from("categories").delete().eq("venue_id", id));
        for (const id of userIds) await step(admin.from("profiles").delete().eq("id", id));
        for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
        for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});

/** F227: pravi JPG (kodira ga sam preglednik) mora proći kroz formu kategorije i završiti kao slika kategorije. */
test("test_AS_067_owner_uploads_a_real_jpg_through_the_category_form", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  try {
    const vid = await fx.venue("A");
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    await login(page, await fx.user("jpg", "owner", vid));
    await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
    await page.goto("/panel/kategorije");

    const jpg = Buffer.from(
      (await page.evaluate(() => {
        const c = document.createElement("canvas");
        c.width = 64;
        c.height = 48;
        const x = c.getContext("2d")!;
        x.fillStyle = "#c81ea0";
        x.fillRect(0, 0, c.width, c.height);
        return c.toDataURL("image/jpeg");
      })).split(",")[1],
      "base64",
    );
    expect([...jpg.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);

    await page.getByRole("button", { name: "Slika kategorije Pića" }).click();
    await page.getByTestId("category-image-input").setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: jpg });
    await expect(page.getByTestId("category-image-preview")).toBeVisible();
    await expect(page.getByTestId("category-image-error")).toHaveCount(0);
    await page.getByRole("button", { name: "Sačuvaj sliku" }).click();
    await expect(page.getByTestId("category-image")).toBeVisible({ timeout: 30_000 });

    const path = (await admin.from("categories").select("image_url").eq("id", cat).single()).data!.image_url as string;
    expect(path).toMatch(new RegExp(`^${vid}/categories/${cat}-[0-9a-f-]{36}\\.(webp|jpg)$`));
    const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/venue-images/${path}`;
    // sačuvana je baš ta slika: dekodira se i ima njene dimenzije
    const size = await page.evaluate(async (u) => {
      const b = await createImageBitmap(await (await fetch(u)).blob());
      return [b.width, b.height];
    }, url);
    expect(size).toEqual([64, 48]);
  } finally {
    expect.soft(await collectCleanup(async (step) => {
      for (const v of fx.venueIds) {
        const l = await step(admin.storage.from("venue-images").list(`${v}/categories`));
        if (l.data?.length) await step(admin.storage.from("venue-images").remove(l.data.map((o) => `${v}/categories/${o.name}`)));
      }
    }), "čišćenje slika").toEqual([]);
    await fx.cleanup();
  }
});
