import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

loadEnvConfig(process.cwd());

test.describe("F024 superadmin kreira lokal sa vlasnikom", () => {
  test("test_AS_050_admin_creates_approved_venue_and_owner_can_login", async ({ page, browser }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const userIds: string[] = [];
    const venueIds: string[] = [];
    const venueName = `test-e2e-f24 Lokal ${sfx}`;
    const ownerName = `test.e24.${sfx}`.slice(0, 30);
    const ownerEmail = `test-e2e-f24-own-${sfx}@example.invalid`;
    try {
      const countMine = async () => (await admin.from("venues").select("id", { count: "exact", head: true }).like("name", `test-e2e-f24 Lokal ${sfx}%`)).count ?? 0;
      const email = `test-e2e-f24-sup-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "superadmin", username: `test.e24s.${sfx}`.slice(0, 30), venue_id: null, display_name: "sup" });

      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill("Lozinka-123");
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });

      await page.getByTestId("admin-nav").getByRole("link", { name: "Novi lokal" }).click();
      await expect(page).toHaveURL(/\/admin\/lokali\/novi$/);
      await page.getByLabel("Naziv lokala").fill(venueName);
      await page.getByLabel("Korisničko ime vlasnika").fill(ownerName);
      await page.getByLabel("Email vlasnika").fill(ownerEmail);
      await page.getByLabel("Lozinka vlasnika").fill("Lozinka-123");
      await page.getByRole("button", { name: "Kreiraj lokal" }).click();
      await expect(page.getByTestId("create-venue-success")).toBeVisible({ timeout: 30_000 });

      const v = (await admin.from("venues").select("id, status, trial_ends_at").eq("name", venueName).single()).data!;
      venueIds.push(v.id as string);
      expect(v.status).toBe("trial");
      const days = (new Date(v.trial_ends_at as string).getTime() - Date.now()) / 86_400_000;
      expect(days).toBeGreaterThan(29);
      expect(days).toBeLessThanOrEqual(30);
      const prof = (await admin.from("profiles").select("id, role, venue_id").eq("username", ownerName).single()).data!;
      userIds.push(prof.id as string);
      expect(prof.role).toBe("owner");
      expect(prof.venue_id).toBe(v.id);
      // nuspojava: samo jedan novi lokal
      expect(await countMine()).toBe(1);

      // neuspjeh: isto korisničko ime -> poruka uz polje, ništa novo
      await page.getByLabel("Naziv lokala").fill(`${venueName} 2`);
      await page.getByLabel("Korisničko ime vlasnika").fill(ownerName);
      await page.getByLabel("Email vlasnika").fill(`x-${ownerEmail}`);
      await page.getByLabel("Lozinka vlasnika").fill("Lozinka-123");
      await page.getByRole("button", { name: "Kreiraj lokal" }).click();
      await expect(page.getByRole("alert").filter({ hasText: "već zauzeto" })).toBeVisible({ timeout: 30_000 });
      expect(await countMine()).toBe(1);

      // vlasnik se odmah može prijaviti u panel (odobren)
      const ctx = await browser.newContext({ baseURL: info.project.use.baseURL });
      const p2 = await ctx.newPage();
      await p2.goto("/prijava");
      await p2.getByLabel("Korisničko ime ili email").fill(ownerName);
      await p2.getByLabel("Lozinka").fill("Lozinka-123");
      await p2.getByRole("button", { name: "Prijavi se" }).click();
      await expect(p2).toHaveURL(/\/panel/, { timeout: 30_000 });
      await ctx.close();
    } finally {
      for (const id of userIds) await admin.from("profiles").delete().eq("id", id);
      for (const id of userIds) await admin.auth.admin.deleteUser(id);
      for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
    }
  });
});
