import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F100 zabrana brisanja stola sa aktivnom porudžbinom", () => {
  test("test_AS_182_owner_sees_reason_and_table_stays_then_served_order_allows_delete_and_history_survives", async ({ page }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const userIds: string[] = [];
    const venueIds: string[] = [];
    try {
      const v = await admin.from("venues").insert({ name: `test-e2e-f100 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
      const vid = v.data!.id as string;
      venueIds.push(vid);
      const t = await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id").single();
      const tid = t.data!.id as string;
      const o = await admin.from("orders").insert({ venue_id: vid, table_id: tid, device_token: "device-f100-e2e", status: "pending" }).select("id").single();
      const email = `test-e2e-f100-own-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "owner", username: `test.e100.${sfx}`.slice(0, 30), venue_id: vid, display_name: "own" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/panel/stolovi");
      await expect(page.getByTestId("table-row")).toHaveCount(1, { timeout: 30_000 });

      await page.getByRole("button", { name: "Obriši Sto 1" }).click();
      await page.getByRole("button", { name: "Da, obriši" }).click();
      await expect(page.getByText("Sto ima aktivne porudžbine — prvo ih završite.")).toBeVisible({ timeout: 30_000 });
      expect((await admin.from("tables").select("id").eq("id", tid)).data).toHaveLength(1);

      await admin.from("orders").update({ status: "served" }).eq("id", o.data!.id);
      await page.reload();
      await page.getByRole("button", { name: "Obriši Sto 1" }).click();
      await page.getByRole("button", { name: "Da, obriši" }).click();
      await expect(page.getByTestId("table-row")).toHaveCount(0, { timeout: 30_000 });
      const ord = await admin.from("orders").select("table_id, table_name, status").eq("id", o.data!.id).single();
      expect(ord.data).toEqual({ table_id: null, table_name: "Sto 1", status: "served" });
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const id of venueIds) await step(admin.from("orders").delete().eq("venue_id", id));
        for (const id of venueIds) await step(admin.from("tables").delete().eq("venue_id", id));
        for (const id of userIds) await step(admin.from("profiles").delete().eq("id", id));
        for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
        for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
