import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F013 registracija vlasnika", () => {
  test("test_AS_024_form_has_four_fields_and_AS_027_short_password_shows_message", async ({ page }) => {
    await page.goto("/registracija");
    await expect(page.locator("form input:not([type=hidden])")).toHaveCount(4);
    await page.getByLabel("Korisničko ime").fill("test.e2e.short");
    await page.getByLabel("Email").fill("test-e2e-short@example.invalid");
    await page.getByLabel("Lozinka").fill("kratko1");
    await page.getByLabel("Naziv lokala").fill("test-e2e lokal");
    await page.getByRole("button", { name: "Registruj se" }).click();
    await expect(page.locator("#password-error")).toContainText("najmanje 8 znakova");
  });

  test("test_AS_024_register_and_login_pages_link_to_each_other", async ({ page }) => {
    await page.goto("/registracija");
    await page.getByRole("link", { name: "Prijavite se" }).click();
    await expect(page).toHaveURL(/\/prijava$/);
    await page.getByRole("link", { name: "Registrujte se" }).click();
    await expect(page).toHaveURL(/\/registracija$/);
  });

  test("test_AS_028_successful_registration_redirects_to_na_cekanju", async ({ page }, info) => {
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const email = `test-e2e-${sfx}@example.invalid`;
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY (lokalno preskačem; u CI-ju je obavezan)");
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    try {
      await page.goto("/registracija");
      await page.getByLabel("Korisničko ime").fill(`test.e2e.${sfx}`);
      await page.getByLabel("Email").fill(email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByLabel("Naziv lokala").fill(`test-e2e ${sfx}`);
      await page.getByRole("button", { name: "Registruj se" }).click();
      await expect(page).toHaveURL(/\/na-cekanju$/, { timeout: 30_000 });
      await expect(page.getByRole("heading")).toContainText("čeka odobrenje");
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        const { data: venue } = await step(admin.from("venues").select("id").eq("name", `test-e2e ${sfx}`).maybeSingle());
        if (venue) {
          const { data: owners } = await step(admin.from("profiles").select("id").eq("venue_id", venue.id));
          await step(admin.from("venues").delete().eq("id", venue.id));
          for (const o of owners ?? []) await step(admin.auth.admin.deleteUser(o.id));
        }
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
