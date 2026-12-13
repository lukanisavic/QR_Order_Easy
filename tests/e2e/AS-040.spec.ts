import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

loadEnvConfig(process.cwd());

test.describe("F025 superadmin postavlja novu lozinku vlasniku", () => {
  test("test_AS_040_admin_resets_owner_password_and_other_owner_unaffected", async ({ page, browser }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const userIds: string[] = [];
    const venueIds: string[] = [];
    const OLD = "StaraLozinka-1";
    const NEW = "NovaLozinka-9";
    try {
      const mkOwner = async (tag: string) => {
        const username = `test.e25${tag}.${sfx}`.slice(0, 30);
        const u = await admin.auth.admin.createUser({ email: `test-e2e-f25-${tag}-${sfx}@example.invalid`, password: OLD, email_confirm: true });
        userIds.push(u.data.user!.id);
        const v = await admin.from("venues").insert({ name: `test-e2e-f25 ${tag} ${sfx}`, status: "active" }).select("id").single();
        venueIds.push(v.data!.id as string);
        await admin.from("profiles").insert({ id: u.data.user!.id, role: "owner", username, venue_id: v.data!.id, display_name: tag });
        return { username, venueId: v.data!.id as string };
      };
      const a = await mkOwner("a");
      const b = await mkOwner("b");
      const email = `test-e2e-f25-sup-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "superadmin", username: `test.e25s.${sfx}`.slice(0, 30), venue_id: null, display_name: "sup" });

      // vlasnik A ima sesiju otvorenu PRIJE reseta
      const pub = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
      const before = await pub.auth.signInWithPassword({ email: `test-e2e-f25-a-${sfx}@example.invalid`, password: OLD });
      expect(before.error).toBeNull();
      const oldAccess = before.data.session!.access_token;
      const oldRefresh = before.data.session!.refresh_token;
      expect((await admin.auth.getUser(oldAccess)).error).toBeNull();

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill("Lozinka-123");
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });

      await page.goto(`/admin/lokali/${a.venueId}/lozinka`);
      await expect(page.getByTestId("owner-username")).toContainText(a.username);
      // neuspjeh: lozinke se ne podudaraju
      await page.getByLabel("Nova lozinka", { exact: true }).fill(NEW);
      await page.getByLabel("Ponovite novu lozinku").fill("Drugo-12345");
      await page.getByRole("button", { name: "Postavi lozinku" }).click();
      await expect(page.getByRole("alert").filter({ hasText: "ne podudaraju" })).toBeVisible();
      // uspjeh
      await page.getByLabel("Ponovite novu lozinku").fill(NEW);
      await page.getByRole("button", { name: "Postavi lozinku" }).click();
      await page.getByRole("button", { name: "Da, postavi" }).click();
      await expect(page.getByTestId("reset-password-success")).toBeVisible({ timeout: 30_000 });

      const login = async (username: string, password: string) => {
        const ctx = await browser.newContext({ baseURL: info.project.use.baseURL });
        const p = await ctx.newPage();
        await p.goto("/prijava");
        await p.getByLabel("Korisničko ime ili email").fill(username);
        await p.getByLabel("Lozinka").fill(password);
        await p.getByRole("button", { name: "Prijavi se" }).click();
        return { p, ctx };
      };
      const ok = await login(a.username, NEW);
      await expect(ok.p).toHaveURL(/\/panel/, { timeout: 30_000 });
      await ok.ctx.close();
      // nova lozinka radi samo za pogođenog vlasnika; drugi lokal nepromijenjen
      const other = await login(b.username, OLD);
      await expect(other.p).toHaveURL(/\/panel/, { timeout: 30_000 });
      await other.ctx.close();
      const ctxA = await browser.newContext({ baseURL: info.project.use.baseURL });
      const pa = await ctxA.newPage();
      await pa.goto("/prijava");
      await pa.getByLabel("Korisničko ime ili email").fill(a.username);
      await pa.getByLabel("Lozinka").fill(OLD);
      const [resp] = await Promise.all([
        pa.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/prijava"), { timeout: 30_000 }),
        pa.getByRole("button", { name: "Prijavi se" }).click(),
      ]);
      expect(resp.status()).toBeLessThan(500);
      await expect(pa.getByRole("alert").filter({ hasText: "Pogrešno korisničko ime/email ili lozinka" }).first()).toBeVisible({ timeout: 30_000 });
      await expect(pa).not.toHaveURL(/\/panel/);
      await ctxA.close();
      // sesija otvorena prije reseta je opozvana: refresh token i access token ne vrijede
      const refreshed = await pub.auth.refreshSession({ refresh_token: oldRefresh });
      expect(refreshed.error).not.toBeNull();
      expect(refreshed.data.session).toBeNull();
      expect((await admin.auth.getUser(oldAccess)).error).not.toBeNull();
    } finally {
      for (const id of userIds) await admin.from("profiles").delete().eq("id", id);
      for (const id of userIds) await admin.auth.admin.deleteUser(id);
      for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
    }
  });
});
