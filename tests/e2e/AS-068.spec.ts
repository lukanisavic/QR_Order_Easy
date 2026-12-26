import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F031 galerija slika kategorije", () => {
  test("test_AS_068_owner_picks_gallery_image_for_category", async ({ page }, info) => {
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
      const vid = await mkV(`test-e2e-f31 Lokal ${sfx}`);
      const otherId = await mkV(`test-e2e-f31 Drugi ${sfx}`);
      const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
      const otherCat = (await admin.from("categories").insert({ venue_id: otherId, name: "Tuđa", position: 1 }).select("id").single()).data!.id as string;
      const email = `test-e2e-f31-own-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e31.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/panel/kategorije");

      await page.getByRole("button", { name: "Slika kategorije Pića" }).click();
      await expect(page.getByTestId("category-gallery")).toBeVisible();
      await page.getByRole("button", { name: "Izaberi sliku: Kafa" }).click();
      await expect(page.getByTestId("category-image")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("category-image")).toHaveAttribute("src", "/galerija/kafa.webp");
      await expect.poll(async () => page.getByTestId("category-image").evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      expect((await admin.from("categories").select("image_url").eq("id", cat).single()).data!.image_url).toBe("/galerija/kafa.webp");
      expect((await page.request.get("/galerija/kafa.webp")).status()).toBe(200);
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
