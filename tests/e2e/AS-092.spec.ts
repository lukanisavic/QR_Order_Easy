import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F038 deaktivacija QR koda", () => {
  test("test_AS_092_AS_093_owner_deactivates_and_reactivates_table_token_unchanged", async ({ page }, info) => {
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
      const vid = await mkV(`test-e2e-f38 Lokal ${sfx}`);
      const otherId = await mkV(`test-e2e-f38 Drugi ${sfx}`);
      await admin.from("tables").insert([
        { venue_id: vid, number: 1, name: "Sto 1" },
        { venue_id: vid, number: 2, name: "Sto 2" },
        { venue_id: otherId, number: 1, name: "Tuđi sto" },
      ]);
      const email = `test-e2e-f38-own-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e38.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });
      const snap = async (v: string) => ((await admin.from("tables").select("name, token, is_active").eq("venue_id", v).order("number")).data ?? []) as { name: string; token: string; is_active: boolean }[];
      const before = await snap(vid);
      const otherBefore = await snap(otherId);

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/panel/stolovi");
      await expect(page.getByTestId("table-row")).toHaveCount(2, { timeout: 30_000 });

      // AS-092: deaktivacija
      await page.getByRole("button", { name: "Deaktiviraj QR kod za Sto 1" }).click();
      const row1 = page.getByTestId("table-row").filter({ hasText: "Sto 1" });
      await expect(row1.getByTestId("table-active-status")).toHaveText("Neaktivan", { timeout: 30_000 });
      let now = await snap(vid);
      expect(now[0].is_active).toBe(false);
      expect(now[1].is_active).toBe(true);
      expect(now.map((r) => r.token)).toEqual(before.map((r) => r.token));
      expect(await snap(otherId)).toEqual(otherBefore);

      // AS-093: ponovna aktivacija, isti token
      await page.getByRole("button", { name: "Aktiviraj QR kod za Sto 1" }).click();
      await expect(row1.getByTestId("table-active-status")).toHaveText("Aktivan", { timeout: 30_000 });
      now = await snap(vid);
      expect(now.map((r) => r.is_active)).toEqual([true, true]);
      expect(now.map((r) => r.token)).toEqual(before.map((r) => r.token));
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
