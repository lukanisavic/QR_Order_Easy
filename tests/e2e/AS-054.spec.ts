import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { cleanupAccounts, randomPassword } from "../helpers/e2e-accounts";
import { collectCleanup } from "../helpers/loud-cleanup";

loadEnvConfig(process.cwd());

const PASSWORD = randomPassword();

test.describe("F039 superadmin uređuje meni lokala", () => {
  test("test_AS_054_superadmin_adds_edits_deletes_categories_and_products_of_any_venue", async ({ page }, info) => {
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
      const vid = await mkV(`test-e2e-f39 Lokal ${sfx}`);
      const otherId = await mkV(`test-e2e-f39 Drugi ${sfx}`);
      const otherCat = (await admin.from("categories").insert({ venue_id: otherId, name: "Tuđa", position: 1 }).select("id").single()).data!.id as string;
      await admin.from("products").insert({ venue_id: otherId, category_id: otherCat, name: "Tuđi proizvod", price: 9.9, position: 1 });

      const email = `test-e2e-f39-sup-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "superadmin", username: `test.e39.${sfx}`.slice(0, 30), venue_id: null, display_name: "sup" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });

      await page.goto(`/admin/lokali/${vid}/meni`);
      await expect(page.getByTestId("categories-empty")).toBeVisible({ timeout: 30_000 });

      // kategorija: neispravan unos pa dodavanje
      await page.getByRole("button", { name: "Dodaj prvu kategoriju" }).click();
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(page.getByTestId("category-name-error")).toBeVisible();
      await page.getByLabel("Naziv kategorije").fill("Pića");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(page.getByTestId("category-row").filter({ hasText: "Pića" })).toBeVisible({ timeout: 30_000 });
      const dbCat = (await admin.from("categories").select("id, name").eq("venue_id", vid)).data!;
      expect(dbCat).toHaveLength(1);

      // izmjena naziva
      await page.getByRole("button", { name: "Izmijeni kategoriju Pića" }).click();
      await page.getByLabel("Naziv kategorije").fill("Napici");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(page.getByTestId("category-row").filter({ hasText: "Napici" })).toBeVisible({ timeout: 30_000 });

      // proizvod: dodavanje, izmjena
      await page.getByRole("button", { name: "Dodaj prvi proizvod" }).click();
      await page.getByLabel("Naziv", { exact: true }).fill("Espreso");
      await page.getByLabel("Kategorija").selectOption({ label: "Napici" });
      await page.getByLabel("Cijena (€)").fill("3,5");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      const row = page.getByTestId("product-row").filter({ hasText: "Espreso" });
      await expect(row.getByTestId("product-price")).toHaveText("3,50 €", { timeout: 30_000 });
      const prod = (await admin.from("products").select("venue_id, price").eq("category_id", dbCat[0].id)).data!;
      expect(prod).toHaveLength(1);
      expect(prod[0].venue_id).toBe(vid);

      await page.getByRole("button", { name: "Izmijeni proizvod Espreso" }).click();
      await page.getByLabel("Cijena (€)").fill("4.2");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(row.getByTestId("product-price")).toHaveText("4,20 €", { timeout: 30_000 });

      // brisanje uz potvrdu: proizvod, pa kategorija
      await page.getByRole("button", { name: "Obriši proizvod Espreso" }).click();
      await page.getByRole("button", { name: "Da, obriši" }).click();
      await expect(page.getByTestId("product-row")).toHaveCount(0, { timeout: 30_000 });
      await page.getByRole("button", { name: "Obriši kategoriju Napici" }).click();
      await page.getByRole("button", { name: "Da, obriši" }).click();
      await expect(page.getByTestId("category-row")).toHaveCount(0, { timeout: 30_000 });
      expect((await admin.from("categories").select("id").eq("venue_id", vid)).data).toHaveLength(0);
      expect((await admin.from("products").select("id").eq("venue_id", vid)).data).toHaveLength(0);

      // nuspojava: drugi lokal netaknut
      const other = (await admin.from("products").select("name, price").eq("venue_id", otherId)).data!;
      expect(other).toHaveLength(1);
      expect(other[0].name).toBe("Tuđi proizvod");
      expect((await admin.from("categories").select("name").eq("venue_id", otherId)).data).toEqual([{ name: "Tuđa" }]);
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const id of venueIds) await step(admin.from("products").delete().eq("venue_id", id));
        for (const id of venueIds) await step(admin.from("categories").delete().eq("venue_id", id));
        expect.soft(await cleanupAccounts(admin, { userIds: userIds, venueIds: venueIds }), "čišćenje test naloga").toEqual([]);
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
