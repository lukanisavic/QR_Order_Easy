import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F032 proizvodi", () => {
  test("test_AS_070_AS_071_AS_073_AS_076_owner_adds_edits_deletes_products_with_euro_prices", async ({ page }, info) => {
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
      const vid = await mkV(`test-e2e-f32 Lokal ${sfx}`);
      const otherId = await mkV(`test-e2e-f32 Drugi ${sfx}`);
      const cat = (await admin.from("categories").insert([{ venue_id: vid, name: "Pića", position: 1 }, { venue_id: vid, name: "Hrana", position: 2 }]).select("id, name")).data!;
      const otherCat = (await admin.from("categories").insert({ venue_id: otherId, name: "Tuđa", position: 1 }).select("id").single()).data!.id as string;
      await admin.from("products").insert({ venue_id: otherId, category_id: otherCat, name: "Tuđi proizvod", price: 9.9, position: 1 });
      const email = `test-e2e-f32-own-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e32.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/panel/proizvodi");
      await expect(page.getByTestId("products-empty")).toBeVisible({ timeout: 30_000 });

      // AS-071: neispravne cijene se odbijaju
      await page.getByRole("button", { name: "Dodaj prvi proizvod" }).click();
      await page.getByLabel("Naziv", { exact: true }).fill("Espreso");
      await page.getByLabel("Kategorija").selectOption({ label: "Pića" });
      for (const bad of ["0", "-1", "3,456", "abc"]) {
        await page.getByLabel("Cijena (€)").fill(bad);
        await page.getByRole("button", { name: "Sačuvaj" }).click();
        await expect(page.getByTestId("product-price-error")).toBeVisible();
      }
      const count = async (v: string) => (await admin.from("products").select("id", { count: "exact", head: true }).eq("venue_id", v)).count;
      expect(await count(vid)).toBe(0);

      // AS-070 + AS-076: dodavanje, prikaz „3,50 €“
      await page.getByLabel("Cijena (€)").fill("3,5");
      await page.getByLabel("Opis (nije obavezan)").fill("Dupli");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      const row = page.getByTestId("product-row").filter({ hasText: "Espreso" });
      await expect(row).toBeVisible({ timeout: 30_000 });
      await expect(row.getByTestId("product-price")).toHaveText("3,50 €");
      const dbRow = (await admin.from("products").select("name, description, price, category_id").eq("venue_id", vid)).data!;
      expect(dbRow).toHaveLength(1);
      expect(dbRow[0]).toMatchObject({ name: "Espreso", description: "Dupli", category_id: cat.find((x) => x.name === "Pića")!.id });
      expect(Number(dbRow[0].price)).toBe(3.5);

      // izmjena
      await page.getByRole("button", { name: "Izmijeni proizvod Espreso" }).click();
      await page.getByLabel("Cijena (€)").fill("4.2");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(row.getByTestId("product-price")).toHaveText("4,20 €", { timeout: 30_000 });

      // AS-073: trajno brisanje uz potvrdu
      await page.getByRole("button", { name: "Obriši proizvod Espreso" }).click();
      await expect(page.getByTestId("product-delete-dialog")).toBeVisible();
      expect(await count(vid)).toBe(1);
      await page.getByRole("button", { name: "Da, obriši" }).click();
      await expect(page.getByTestId("product-row")).toHaveCount(0, { timeout: 30_000 });
      expect(await count(vid)).toBe(0);

      // nuspojava: tuđi lokal netaknut
      const other = (await admin.from("products").select("name, price").eq("venue_id", otherId)).data!;
      expect(other).toHaveLength(1);
      expect(other[0].name).toBe("Tuđi proizvod");
      expect(Number(other[0].price)).toBe(9.9);
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const id of venueIds) await step(admin.from("products").delete().eq("venue_id", id));
        for (const id of venueIds) await step(admin.from("categories").delete().eq("venue_id", id));
        for (const id of userIds) await step(admin.from("profiles").delete().eq("id", id));
        for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
        for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
