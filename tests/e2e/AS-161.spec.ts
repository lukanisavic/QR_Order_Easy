import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

loadEnvConfig(process.cwd());

const OLD = randomPassword();
const NEW = randomPassword();

test.describe("F118 promjena lozinke: dokaz na pravoj bazi", () => {
  test("test_AS_161_owner_changes_password_new_works_old_fails_other_session_revoked", async ({ browser }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY (lokalno preskačem; u CI-ju je obavezan)");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    let userId: string | undefined;
    let venueId: string | undefined;
    const email = `test-e2e-f118-${sfx}@example.invalid`;
    const login = async (page: Page, password: string) => {
      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(email);
      await page.getByLabel("Lozinka").fill(password);
      await page.getByRole("button", { name: "Prijavi se" }).click();
    };
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const ctxC = await browser.newContext();
    try {
      const v = await admin.from("venues").insert({ name: `test-e2e-f118 ${sfx}`, status: "active" }).select("id").single();
      venueId = v.data!.id as string;
      const c = await admin.auth.admin.createUser({ email, password: OLD, email_confirm: true });
      userId = c.data.user!.id;
      await admin.from("profiles").insert({ id: userId, role: "owner", username: `test.e118.${sfx}`.slice(0, 30), venue_id: venueId, display_name: "f118" });

      // Starija sesija (A) i sesija iz koje se mijenja lozinka (B)
      const a = await ctxA.newPage();
      await login(a, OLD);
      await expect(a).toHaveURL(/\/panel/, { timeout: 30_000 });
      const b = await ctxB.newPage();
      await login(b, OLD);
      await expect(b).toHaveURL(/\/panel/, { timeout: 30_000 });

      await b.goto("/nalog");
      await b.getByLabel("Trenutna lozinka").fill(OLD);
      await b.getByLabel("Nova lozinka", { exact: true }).fill(NEW);
      await b.getByLabel("Potvrda nove lozinke").fill(NEW);
      await b.getByRole("button", { name: "Promijeni lozinku" }).click();
      await expect(b.getByText("Lozinka je promijenjena.")).toBeVisible({ timeout: 30_000 });

      // Sesija koja je promijenila lozinku ostaje važeća
      await b.goto("/panel");
      await expect(b).toHaveURL(/\/panel/);

      // Starija sesija više ne dolazi do /panel
      await a.goto("/panel");
      await expect(a).not.toHaveURL(/\/panel/, { timeout: 30_000 });

      // Nova lozinka radi, stara ne
      const c1 = await ctxC.newPage();
      await login(c1, OLD);
      await expect(c1).toHaveURL(/\/prijava/);
      await expect(c1.getByRole("alert")).toBeVisible();
      await login(c1, NEW);
      await expect(c1).toHaveURL(/\/panel/, { timeout: 30_000 });
    } finally {
      await Promise.allSettled([ctxA.close(), ctxB.close(), ctxC.close()]);
      expect.soft(await collectCleanup(async (step) => {
        if (userId) await step(admin.from("profiles").delete().eq("id", userId));
        if (userId) await step(admin.auth.admin.deleteUser(userId));
        if (venueId) await step(admin.from("venues").delete().eq("id", venueId));
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
