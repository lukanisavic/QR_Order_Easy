import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F014 ekran na čekanju", () => {
  test("test_AS_029_registered_owner_sees_pending_screen_and_AS_045_rejected_sees_not_approved", async ({ page }, info) => {
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const email = `test-e2e-f14-${sfx}@example.invalid`;
    const venueName = `test-e2e-f14 ${sfx}`;
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY (lokalno preskačem; u CI-ju je obavezan)");
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    try {
      await page.goto("/registracija");
      await page.getByLabel("Korisničko ime").fill(`test.f14.${sfx}`);
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByLabel("Naziv lokala").fill(venueName);
      await page.getByRole("button", { name: "Registruj se" }).click();
      await expect(page).toHaveURL(/\/na-cekanju$/, { timeout: 30_000 });
      await expect(page.getByRole("heading")).toContainText("čeka odobrenje");
      await expect(page.getByRole("button", { name: "Odjavi se" })).toBeVisible();

      const upd = await admin.from("venues").update({ status: "rejected" }).eq("name", venueName).select("id");
      expect(upd.data?.length).toBe(1);
      await page.reload();
      await expect(page).toHaveURL(/\/odbijen$/, { timeout: 30_000 });
      await expect(page.getByRole("heading")).toContainText("Zahtjev nije odobren");

      await page.getByRole("button", { name: "Odjavi se" }).click();
      await expect(page).toHaveURL(/\/prijava/);
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        const { data: venue } = await step(admin.from("venues").select("id").eq("name", venueName).maybeSingle());
        if (venue) {
          const { data: owners } = await step(admin.from("profiles").select("id").eq("venue_id", venue.id));
          await step(admin.from("venues").delete().eq("id", venue.id));
          for (const o of owners ?? []) await step(admin.auth.admin.deleteUser(o.id));
        }
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
