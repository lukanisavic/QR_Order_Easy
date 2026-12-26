import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { cleanupAccounts, randomPassword } from "../helpers/e2e-accounts";

loadEnvConfig(process.cwd());

const PASSWORD = randomPassword();

test.describe("F021 kartice lokala", () => {
  test("test_AS_041_042_056_037_admin_venues_grid_search_and_isolation", async ({ page, request }, info) => {
    test.setTimeout(180_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY (lokalno preskačem; u CI-ju je obavezan)");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    const names = { pend: `test-e2e-f21 Cekanje ${sfx}`, act: `test-e2e-f21 Aktivni ${sfx}`, other: `test-e2e-f21 Tudji ${sfx}` };
    const ids: string[] = [];
    const venueIds: string[] = [];
    const mkVenue = async (name: string, status: "pending" | "active" | "trial", trial: string | null = null) => {
      const r = await admin.from("venues").insert({ name, status, trial_ends_at: trial }).select("id").single();
      venueIds.push(r.data!.id as string);
      return r.data!.id as string;
    };
    try {
      await mkVenue(names.pend, "pending");
      await mkVenue(names.other, "active");
      const actId = await mkVenue(names.act, "trial", "2030-01-15T12:00:00Z");
      const mk = async (tag: string, role: "owner" | "staff" | "superadmin") => {
        const email = `test-e2e-f21-${tag}-${sfx}@example.invalid`;
        const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
        ids.push(c.data.user!.id);
        await admin.from("profiles").insert({
          id: c.data.user!.id, role, username: `test.e21${tag}.${sfx}`.slice(0, 30),
          venue_id: role === "superadmin" ? null : actId, display_name: tag,
        });
        return email;
      };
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

      // anonimni: HTML ne sadrži podatke lokala
      for (const p of ["/admin", "/admin/lokali"]) {
        const html = await (await request.get(p)).text();
        expect(html).not.toContain(names.act);
        expect(html).not.toContain(names.other);
        expect(html).not.toContain(names.pend);
      }

      // superadmin
      await login(sup);
      await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
      const pending = page.getByTestId("venues-pending");
      await expect(pending.getByText(names.pend)).toBeVisible({ timeout: 30_000 });
      await expect(pending.getByTestId("venue-pending-flag").first()).toBeVisible();
      await expect(pending.getByText(names.act)).toHaveCount(0);
      const card = page.getByTestId("venues-all").getByTestId("venue-card").filter({ hasText: names.act });
      await expect(card).toBeVisible();
      await expect(card.getByTestId("venue-status")).toHaveText("Proba");
      await expect(card.getByTestId("venue-trial")).toContainText("2030");
      // pretraga
      await page.getByLabel("Pretraga lokala po nazivu").fill(`Aktivni ${sfx}`);
      await page.getByRole("button", { name: "Traži" }).click();
      await expect(page).toHaveURL(/q=/);
      await expect(page.getByText(names.act)).toBeVisible();
      await expect(page.getByText(names.pend)).toHaveCount(0);
      await page.goto("/admin?q=nepostojeci-lokal-xyz");
      await expect(page.getByTestId("venues-no-results")).toBeVisible();
      await page.goto("/admin/lokali");
      await expect(page.getByTestId("venues-pending")).toBeVisible();
      await logout();

      // AS-037: vlasnik i zaposleni su preusmjereni (ne 404) i HTML ne curi podatke
      for (const [who, home] of [[own, /\/panel$/], [stf, /\/osoblje$/]] as const) {
        await login(who);
        await expect(page).toHaveURL(home, { timeout: 30_000 });
        const resp = await page.goto("/admin/lokali");
        expect(resp?.status()).toBe(200);
        await expect(page).toHaveURL(home, { timeout: 15_000 });
        const html = await page.content();
        // F219: vlasnik i zaposleni vide ime SVOG lokala (naslov i podnožje trake); tuđi lokali i spisak superadmina ne smiju
        expect(html).not.toContain(names.pend);
        expect(html).not.toContain(names.other);
        for (const marker of ['data-testid="venues-all"', 'data-testid="venues-pending"', 'data-testid="venue-card"']) expect(html).not.toContain(marker);
        await logout();
      }

      // nuspojava: nijedan lokal nije izmijenjen
      const after = await admin.from("venues").select("status").in("id", venueIds);
      expect(after.data!.map((r) => r.status).sort()).toEqual(["active", "pending", "trial"]);
    } finally {
      expect.soft(await cleanupAccounts(admin, { userIds: ids, venueIds: venueIds }), "čišćenje test naloga").toEqual([]);
    }
  });
});
