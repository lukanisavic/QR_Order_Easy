import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

loadEnvConfig(process.cwd());

test.describe("F026 proba ističe za 7 dana", () => {
  test("test_AS_053_admin_sees_trials_expiring_within_7_days_sorted", async ({ page }, info) => {
    test.setTimeout(180_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY (lokalno preskačem; u CI-ju je obavezan)");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
    const inDays = (d: number) => new Date(Date.now() + d * 86_400_000 + 3_600_000).toISOString();
    const names = { soon: `test-e2e-f26 Uskoro ${sfx}`, mid: `test-e2e-f26 Sredina ${sfx}`, far: `test-e2e-f26 Daleko ${sfx}` };
    const venueIds: string[] = [];
    const userIds: string[] = [];
    try {
      for (const [n, d] of [[names.mid, 5], [names.soon, 2], [names.far, 25]] as const) {
        const r = await admin.from("venues").insert({ name: n, status: "trial", trial_ends_at: inDays(d) }).select("id").single();
        venueIds.push(r.data!.id as string);
      }
      const email = `test-e2e-f26-sup-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({ id: c.data.user!.id, role: "superadmin", username: `test.e26.${sfx}`.slice(0, 30), venue_id: null, display_name: "sup" });
      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill("Lozinka-123");
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
      const section = page.getByTestId("trial-expiring");
      await expect(section.getByText(names.soon)).toBeVisible({ timeout: 30_000 });
      await expect(section.getByText(names.mid)).toBeVisible();
      await expect(section.getByText(names.far)).toHaveCount(0);
      const texts = await section.getByTestId("trial-expiring-item").allTextContents();
      const iSoon = texts.findIndex((t) => t.includes(names.soon));
      const iMid = texts.findIndex((t) => t.includes(names.mid));
      expect(iSoon).toBeGreaterThanOrEqual(0);
      expect(iSoon).toBeLessThan(iMid);
    } finally {
      for (const id of userIds) {
        await admin.from("profiles").delete().eq("id", id);
        await admin.auth.admin.deleteUser(id);
      }
      for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
    }
  });
});
