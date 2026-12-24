import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

loadEnvConfig(process.cwd());

test.describe("F022 odobravanje i odbijanje lokala", () => {
  test("test_AS_043_044_045_admin_approves_and_rejects_venues", async ({ page }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY (lokalno preskačem; u CI-ju je obavezan)");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    const names = { ok: `test-e2e-f22 Odobri ${sfx}`, no: `test-e2e-f22 Odbij ${sfx}`, other: `test-e2e-f22 Drugi ${sfx}` };
    const userIds: string[] = [];
    const venueIds: string[] = [];
    const mkVenue = async (name: string) => {
      const r = await admin.from("venues").insert({ name, status: "pending" }).select("id").single();
      venueIds.push(r.data!.id as string);
      return r.data!.id as string;
    };
    const mkUser = async (tag: string, role: "owner" | "superadmin", venueId: string | null) => {
      const email = `test-e2e-f22-${tag}-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: "Lozinka-123", email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({
        id: c.data.user!.id, role, username: `test.e22${tag}.${sfx}`.slice(0, 30), venue_id: venueId, display_name: tag,
      });
      return email;
    };
    const login = async (who: string) => {
      await page.goto("/prijava");
      await page.getByLabel("Korisničko ime ili email").fill(who);
      await page.getByLabel("Lozinka").fill("Lozinka-123");
      await page.getByRole("button", { name: "Prijavi se" }).click();
    };
    const logout = async () => {
      await page.getByRole("button", { name: "Odjavi se" }).click();
      await expect(page).toHaveURL(/\/prijava/);
    };
    const status = async (id: string) =>
      (await admin.from("venues").select("status, trial_ends_at").eq("id", id).single()).data!;
    try {
      const okId = await mkVenue(names.ok);
      const noId = await mkVenue(names.no);
      const otherId = await mkVenue(names.other);
      const sup = await mkUser("sup", "superadmin", null);
      const ownOk = await mkUser("ok", "owner", okId);
      const ownNo = await mkUser("no", "owner", noId);

      // prije odluke: vlasnik čeka
      await login(ownOk);
      await expect(page).toHaveURL(/\/na-cekanju/, { timeout: 30_000 });
      await logout();

      await login(sup);
      await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
      const cardOf = (n: string) => page.getByTestId("venue-card").filter({ hasText: n });

      // odobri
      const before = Date.now();
      await cardOf(names.ok).getByRole("button", { name: "Odobri" }).click();
      await expect(cardOf(names.ok).getByTestId("venue-status")).toHaveText("Proba", { timeout: 30_000 });
      const approved = await status(okId);
      expect(approved.status).toBe("trial");
      const days = (new Date(approved.trial_ends_at!).getTime() - before) / 86_400_000;
      // kraj dana (Europe/Podgorica) 30 dana od dana odobrenja: 29.x do 31 dana od trenutka klika
      expect(days).toBeGreaterThan(29);
      expect(days).toBeLessThanOrEqual(31);
      const hm = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Podgorica", hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).format(new Date(approved.trial_ends_at!));
      expect(hm).toBe("23:59");

      // odbij sa potvrdom (otkaži ne mijenja ništa)
      await cardOf(names.no).getByRole("button", { name: "Odbij" }).click();
      await page.getByRole("button", { name: "Otkaži" }).click();
      expect((await status(noId)).status).toBe("pending");
      await cardOf(names.no).getByRole("button", { name: "Odbij" }).click();
      await page.getByRole("button", { name: "Da, odbij" }).click();
      await expect(cardOf(names.no).getByTestId("venue-status")).toHaveText("Odbijen", { timeout: 30_000 });
      const rejected = await status(noId);
      expect(rejected.status).toBe("rejected");
      expect(rejected.trial_ends_at).toBeNull();

      // nuspojava: treći lokal nepromijenjen
      expect((await status(otherId)).status).toBe("pending");
      await logout();

      // AS-043: odobreni vlasnik dobija panel
      await login(ownOk);
      await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
      await logout();

      // AS-045: odbijeni vlasnik ne ulazi u panel
      await login(ownNo);
      await expect(page).toHaveURL(/\/odbijen/, { timeout: 30_000 });
      await expect(page.getByText("Zahtjev nije odobren")).toBeVisible();
      const resp = await page.goto("/panel");
      expect(resp?.status()).toBe(200);
      await expect(page).toHaveURL(/\/odbijen/, { timeout: 15_000 });
    } finally {
      for (const id of userIds) await admin.from("profiles").delete().eq("id", id);
      for (const id of userIds) await admin.auth.admin.deleteUser(id);
      for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
    }
  });
});
