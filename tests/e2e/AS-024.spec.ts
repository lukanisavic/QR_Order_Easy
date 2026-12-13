import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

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
      await page.getByLabel("Lozinka").fill("Lozinka-123");
      await page.getByLabel("Naziv lokala").fill(`test-e2e ${sfx}`);
      await page.getByRole("button", { name: "Registruj se" }).click();
      await expect(page).toHaveURL(/\/na-cekanju$/, { timeout: 30_000 });
      await expect(page.getByRole("heading")).toContainText("čeka odobrenje");
    } finally {
      await admin.from("venues").delete().eq("name", `test-e2e ${sfx}`);
      const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
      const u = data?.users.find((x) => x.email === email);
      if (u) await admin.auth.admin.deleteUser(u.id);
    }
  });
});
