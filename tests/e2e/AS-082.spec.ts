import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F034 stolovi", () => {
  test("test_AS_082_AS_083_AS_084_AS_095_owner_adds_renames_deletes_tables", async ({ page }, info) => {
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
      const vid = await mkV(`test-e2e-f34 Lokal ${sfx}`);
      const otherId = await mkV(`test-e2e-f34 Drugi ${sfx}`);
      await admin.from("tables").insert({ venue_id: otherId, number: 1, name: "Tuđi sto" });
      const email = `test-e2e-f34-own-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e34.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });
      const names = async () => ((await admin.from("tables").select("name, number").eq("venue_id", vid).order("number")).data ?? []).map((r) => r.name);

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/panel/stolovi");
      await expect(page.getByTestId("tables-empty")).toBeVisible({ timeout: 30_000 });

      // AS-082
      await page.getByRole("button", { name: "Dodaj jedan sto" }).click();
      await expect(page.getByTestId("table-row").filter({ hasText: "Sto 1" })).toBeVisible({ timeout: 30_000 });
      expect(await names()).toEqual(["Sto 1"]);

      // AS-083 (neispravno pa ispravno)
      await page.getByLabel("Broj stolova (1–50)").fill("99");
      await page.getByRole("button", { name: "Dodaj stolove" }).click();
      await expect(page.getByTestId("tables-count-error")).toBeVisible();
      expect(await names()).toHaveLength(1);
      await page.getByLabel("Broj stolova (1–50)").fill("3");
      await page.getByRole("button", { name: "Dodaj stolove" }).click();
      await expect(page.getByTestId("table-row")).toHaveCount(4, { timeout: 30_000 });
      expect(await names()).toEqual(["Sto 1", "Sto 2", "Sto 3", "Sto 4"]);

      // AS-084
      await page.getByRole("button", { name: "Preimenuj Sto 2" }).click();
      await page.getByLabel("Naziv stola").fill("Terasa");
      await page.getByRole("button", { name: "Sačuvaj" }).click();
      await expect(page.getByTestId("table-row").filter({ hasText: "Terasa" })).toBeVisible({ timeout: 30_000 });
      expect(await names()).toEqual(["Sto 1", "Terasa", "Sto 3", "Sto 4"]);

      // AS-095
      await page.getByRole("button", { name: "Obriši Sto 3" }).click();
      await page.getByRole("button", { name: "Da, obriši" }).click();
      await expect(page.getByTestId("table-row")).toHaveCount(3, { timeout: 30_000 });
      expect(await names()).toEqual(["Sto 1", "Terasa", "Sto 4"]);

      // sljedeći slobodan broj popunjava rupu
      await page.getByRole("button", { name: "Dodaj jedan sto" }).click();
      await expect(page.getByTestId("table-row")).toHaveCount(4, { timeout: 30_000 });
      expect(await names()).toEqual(["Sto 1", "Terasa", "Sto 3", "Sto 4"]);

      // nuspojava: tuđi lokal netaknut
      const other = (await admin.from("tables").select("name").eq("venue_id", otherId)).data!;
      expect(other).toEqual([{ name: "Tuđi sto" }]);
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const id of venueIds) await step(admin.from("tables").delete().eq("venue_id", id));
        for (const id of userIds) await step(admin.from("profiles").delete().eq("id", id));
        for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
        for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
