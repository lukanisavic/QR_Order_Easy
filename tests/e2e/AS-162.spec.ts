import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { cleanupAccounts, randomPassword } from "../helpers/e2e-accounts";

loadEnvConfig(process.cwd());

const PASSWORD = randomPassword();

const ROLES = [
  { role: "owner", url: /\/panel$/, path: "/panel" },
  { role: "staff", url: /\/osoblje$/, path: "/osoblje" },
  { role: "superadmin", url: /\/admin$/, path: "/admin" },
] as const;

for (const r of ROLES) {
  test(`test_AS_162_163_panel_language_default_and_switch_persist_${r.role}`, async ({ page }, info) => {
    test.setTimeout(90_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY (lokalno preskačem; u CI-ju je obavezan)");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}${r.role.slice(0, 2)}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const v = await admin.from("venues").insert({ name: `test-e2e-f19 ${sfx}`, status: "active" }).select("id").single();
    const email = `test-e2e-f19-${sfx}@example.invalid`;
    const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    const uid = c.data.user!.id;
    try {
      await admin.from("profiles").insert({
        id: uid, role: r.role, username: `test.e19.${sfx}`.slice(0, 30),
        venue_id: r.role === "superadmin" ? null : v.data!.id, display_name: "o",
      });
      const login = async (en: boolean) => {
        await page.goto("/prijava");
        await page.getByLabel(en ? "Username or email" : "Korisničko ime ili email").fill(email);
        await page.getByLabel(en ? "Password" : "Lozinka").fill(PASSWORD);
        await page.getByRole("button", { name: en ? "Log in" : "Prijavi se" }).click();
        await expect(page).toHaveURL(r.url, { timeout: 30_000 });
      };
      await login(false);
      await expect(page.getByRole("button", { name: "Odjavi se" })).toBeVisible();
      await page.getByRole("button", { name: "English" }).click();
      await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
      await page.reload();
      await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
      // Kolačić je širok (path "/"): ostaje i na drugoj stranici.
      await page.goto("/nalog");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("My account");
      await page.goto(r.path);
      await page.getByRole("button", { name: "Log out" }).click();
      await expect(page).toHaveURL(/\/prijava$/, { timeout: 30_000 });
      // Jezik je po uređaju: nakon odjave login je i dalje na engleskom.
      await login(true);
      await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
    } finally {
      expect.soft(await cleanupAccounts(admin, { userIds: [uid], venueIds: [v.data!.id as string] }), "čišćenje test naloga").toEqual([]);
    }
  });
}
