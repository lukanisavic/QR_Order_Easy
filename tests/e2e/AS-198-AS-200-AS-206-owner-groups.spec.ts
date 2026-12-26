import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F214 grupe i prijedlozi", () => {
  test("test_AS_198_AS_200_AS_206_owner_adds_suggestion_and_picks_first_group", async ({ page }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const userIds: string[] = [];
    const venueIds: string[] = [];
    try {
      const v = await admin.from("venues").insert({ name: `test-e2e-f214 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
      const vid = v.data!.id as string;
      venueIds.push(vid);
      const email = `test-e2e-f214-own-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e214.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });

      // AS-206 + AS-198: prijedlog popunjava naziv, grupu i sliku
      await page.goto("/panel/kategorije");
      await page.getByRole("button", { name: "Dodaj prvu kategoriju" }).click();
      await page.getByTestId("category-group").getByText("Hrana").click();
      await page.getByRole("button", { name: "Pizze", exact: true }).click();
      await expect(page.getByLabel("Naziv kategorije")).toHaveValue("Pizze");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(page.getByTestId("category-group-hrana").getByTestId("category-name")).toHaveText("Pizze", { timeout: 30_000 });
      const row = async () => (await admin.from("categories").select("name, menu_group, image_url").eq("venue_id", vid)).data;
      expect(await row()).toEqual([{ name: "Pizze", menu_group: "hrana", image_url: "/galerija/pice.webp" }]);
      await page.getByRole("button", { name: "Dodaj kategoriju" }).click();
      await page.getByTestId("category-group").getByText("Hrana").click();
      await expect(page.getByTestId("category-suggestions").getByRole("button", { name: "Pizze", exact: true })).toHaveCount(0);
      await page.getByRole("button", { name: "Otkaži" }).click();

      // AS-200: prva grupa u podešavanjima; spisak kategorija prati taj redosljed
      await page.goto("/panel/podesavanja");
      await page.getByTestId("first-menu-group").getByText("Hrana").click();
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect.poll(async () => (await admin.from("venues").select("first_menu_group").eq("id", vid).single()).data!.first_menu_group, { timeout: 30_000 }).toBe("hrana");
      await admin.from("categories").insert({ venue_id: vid, name: "Kafa", menu_group: "pice", position: 0 });
      await page.goto("/panel/kategorije");
      await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Hrana", "Piće"], { timeout: 30_000 });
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
