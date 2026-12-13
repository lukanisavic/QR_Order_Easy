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
  const made: string[] = [];
  const mk = async (tag: string, role: "owner" | "staff" | "superadmin") => {
    const email = `test-e2e-f19-${tag}-${sfx}@example.invalid`;
    const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
    const uid = c.data.user!.id;
    made.push(uid);
    await admin.from("profiles").insert({ id: uid, role, username: `test.e19${tag}.${sfx}`.slice(0, 30), venue_id: role === "superadmin" ? null : v.data!.id, display_name: tag });
    return email;
  };
  const login = async (email: string, url: RegExp) => {
    await page.goto("/prijava");
    await page.getByLabel("Korisničko ime ili email").fill(email);
    await page.getByLabel("Lozinka").fill("Lozinka-123");
    await page.getByRole("button", { name: "Prijavi se" }).click();
    await expect(page).toHaveURL(url, { timeout: 30_000 });
  };
  try {
    const owner = await mk("own", "owner");
    const staff = await mk("stf", "staff");
    const sup = await mk("sup", "superadmin");
    for (const [email, url] of [[owner, /\/panel$/], [staff, /\/osoblje$/], [sup, /\/admin$/]] as const) {
      await page.context().clearCookies();
      await login(email, url);
      await expect(page.getByRole("button", { name: "Odjavi se" })).toBeVisible();
      await page.getByRole("button", { name: "English" }).click();
      await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
      await page.reload();
      await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
      // Kolačić je širok (path "/"): važi i na /nalog.
      await page.goto("/nalog");
      await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Moj nalog");
      await page.goto(url.source.includes("panel") ? "/panel" : url.source.includes("osoblje") ? "/osoblje" : "/admin");
      // Odjava pa ponovna prijava: jezik je po uređaju, ostaje engleski.
      await page.getByRole("button", { name: "Log out" }).click();
      await expect(page).toHaveURL(/\/prijava$/, { timeout: 30_000 });
      await login(email, url);
      await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
    }
  } finally {
    for (const id of made) {
      await admin.from("profiles").delete().eq("id", id);
      await admin.auth.admin.deleteUser(id);
    }
    await admin.from("venues").delete().eq("id", v.data!.id);
  }
});
