import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

loadEnvConfig(process.cwd());

test("test_AS_162_163_panel_language_default_and_switch_persist", async ({ page }, info) => {
  test.setTimeout(120_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY (lokalno preskačem; u CI-ju je obavezan)");
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const v = await admin.from("venues").insert({ name: `test-e2e-f19 ${sfx}`, status: "active" }).select("id").single();
  const email = `test-e2e-f19-${sfx}@example.invalid`;
  const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
  const uid = c.data.user!.id;
  try {
    await admin.from("profiles").insert({ id: uid, role: "owner", username: `test.e19.${sfx}`.slice(0, 30), venue_id: v.data!.id, display_name: "o" });
    await page.goto("/prijava");
    await page.getByLabel("Korisničko ime ili email").fill(email);
    await page.getByLabel("Lozinka").fill("Lozinka-123");
    await page.getByRole("button", { name: "Prijavi se" }).click();
    await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Odjavi se" })).toBeVisible();
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
  } finally {
    await admin.from("profiles").delete().eq("id", uid);
    await admin.auth.admin.deleteUser(uid);
    await admin.from("venues").delete().eq("id", v.data!.id);
  }
});
