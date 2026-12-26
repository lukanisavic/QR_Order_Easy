import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F028 kategorije", () => {
  test("test_AS_063_064_065_owner_creates_renames_deletes_category", async ({ page }, info) => {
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
      const vid = await mkV(`test-e2e-f28 Lokal ${sfx}`);
      const otherId = await mkV(`test-e2e-f28 Drugi ${sfx}`);
      const other = await admin.from("categories").insert({ venue_id: otherId, name: "Tuđa" }).select("id").single();
      const email = `test-e2e-f28-own-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e28.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/panel/kategorije");
      await expect(page.getByTestId("categories-empty")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText("Tuđa")).toHaveCount(0);

      // AS-063
      await page.getByRole("button", { name: "Dodaj prvu kategoriju" }).click();
      await page.getByLabel("Naziv kategorije").fill("Pića");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(page.getByTestId("category-name").filter({ hasText: "Pića" })).toBeVisible({ timeout: 30_000 });
      const rows = async () => (await admin.from("categories").select("id, name").eq("venue_id", vid)).data!;
      expect((await rows()).map((r) => r.name)).toEqual(["Pića"]);
      const catId = (await rows())[0].id;

      // AS-064
      await page.getByRole("button", { name: "Izmijeni kategoriju Pića" }).click();
      await page.getByLabel("Naziv kategorije").fill("Napici");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(page.getByTestId("category-name").filter({ hasText: "Napici" })).toBeVisible({ timeout: 30_000 });
      expect((await rows())[0].name).toBe("Napici");

      // AS-065: sa proizvodima traži potvrdu sa brojem
      await admin.from("products").insert([
        { venue_id: vid, category_id: catId, name: "Kafa", price: 1.5 },
        { venue_id: vid, category_id: catId, name: "Sok", price: 2 },
      ]);
      await page.reload();
      await page.getByRole("button", { name: "Obriši kategoriju Napici" }).click();
      await expect(page.getByTestId("category-delete-dialog")).toContainText("2 proizvoda");
      await page.getByRole("button", { name: "Otkaži" }).click();
      expect(await rows()).toHaveLength(1);
      await page.getByRole("button", { name: "Obriši kategoriju Napici" }).click();
      await page.getByRole("button", { name: "Da, obriši" }).click();
      await expect(page.getByTestId("categories-empty")).toBeVisible({ timeout: 30_000 });
      expect(await rows()).toHaveLength(0);
      expect((await admin.from("products").select("id").eq("venue_id", vid)).data).toHaveLength(0);

      // nuspojava: tuđi lokal netaknut
      const o = await admin.from("categories").select("name").eq("id", other.data!.id).single();
      expect(o.data!.name).toBe("Tuđa");
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const id of venueIds) await step(admin.from("categories").delete().eq("venue_id", id));
        for (const id of userIds) await step(admin.from("profiles").delete().eq("id", id));
        for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
        for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
