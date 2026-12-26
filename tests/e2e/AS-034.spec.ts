import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { cleanupAccounts, randomPassword } from "../helpers/e2e-accounts";

loadEnvConfig(process.cwd());

const PASSWORD = randomPassword();

test.describe("F016 preusmjeravanje po ulozi", () => {
  test("test_AS_034_035_036_037_038_role_flow", async ({ page }, info) => {
    test.setTimeout(180_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY (lokalno preskačem; u CI-ju je obavezan)");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    const ids: string[] = [];
    const v = await admin.from("venues").insert({ name: `test-e2e-f16 ${sfx}`, status: "active" }).select("id").single();
    const venueId = v.data!.id as string;
    const mk = async (tag: string, role: "owner" | "staff" | "superadmin") => {
      const email = `test-e2e-f16-${tag}-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      ids.push(c.data.user!.id);
      await admin.from("profiles").insert({
        id: c.data.user!.id, role, username: `test.e16${tag}.${sfx}`.slice(0, 30),
        venue_id: role === "superadmin" ? null : venueId, display_name: tag,
      });
      return email;
    };
    try {
      const sup = await mk("sup", "superadmin");
      const own = await mk("own", "owner");
      const stf = await mk("stf", "staff");
      const login = async (who: string) => {
        await page.goto("/prijava");
        await page.getByLabel("Korisničko ime ili email").fill(who);
        await page.getByLabel("Lozinka").fill(PASSWORD);
        await page.getByRole("button", { name: "Prijavi se" }).click();
      };
      const logout = async () => {
        await page.getByRole("button", { name: "Odjavi se" }).click();
        await expect(page).toHaveURL(/\/prijava/);
      };

      const reopenAfterLogout = async () => {
        for (const p of ["/panel", "/osoblje"]) {
          await page.goto(p);
          await expect(page).toHaveURL(/\/prijava/);
        }
      };

      // AS-036: neprijavljen
      for (const p of ["/admin", "/panel", "/osoblje"]) {
        await page.goto(p);
        await expect(page).toHaveURL(/\/prijava/);
      }
      // AS-034 + AS-037 (superadmin)
      await login(sup);
      await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
      await logout();
      // AS-035: nakon odjave zaštićena stranica vodi na prijavu
      await page.goto("/admin");
      await expect(page).toHaveURL(/\/prijava/);

      await login(own);
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await page.goto("/admin");
      await expect(page).toHaveURL(/\/panel$/);
      await logout();
      // AS-035: ni vlasnik poslije odjave ne može ponovo otvoriti zaštićene stranice
      await reopenAfterLogout();

      await login(stf);
      await expect(page).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
      await page.goto("/admin");
      await expect(page).toHaveURL(/\/osoblje$/);
      for (const s of ["proizvodi", "kategorije", "stolovi", "zaposleni", "statistika", "podesavanja"]) {
        await page.goto(`/panel/${s}`);
        await expect(page).toHaveURL(/\/osoblje$/);
      }
      await logout();
      await reopenAfterLogout();
    } finally {
      expect.soft(await cleanupAccounts(admin, { userIds: ids, venueIds: [venueId] }), "čišćenje test naloga").toEqual([]);
    }
  });
});
