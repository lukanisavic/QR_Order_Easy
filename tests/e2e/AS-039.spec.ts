import { loadEnvConfig } from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { collectCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

loadEnvConfig(process.cwd());

test.describe("F116 pravi gate: na čekanju, odbijen, isključen", () => {
  test("test_AS_029_039_045_blocked_venues_land_on_their_screens", async ({ page }, info) => {
    test.setTimeout(240_000);
    test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY (lokalno preskačem; u CI-ju je obavezan)");
    const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    });
    const userIds: string[] = [];
    const venueIds: string[] = [];
    const mk = async (tag: string, role: "owner" | "staff", status: "pending" | "rejected" | "disabled", venueId?: string) => {
      let vid = venueId;
      if (!vid) {
        const v = await admin.from("venues").insert({ name: `test-e2e-f116 ${tag} ${sfx}`, status }).select("id").single();
        vid = v.data!.id as string;
        venueIds.push(vid);
      }
      const email = `test-e2e-f116-${tag}-${sfx}@example.invalid`;
      const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
      userIds.push(c.data.user!.id);
      await admin.from("profiles").insert({
        id: c.data.user!.id, role, username: `test.e116${tag}.${sfx}`.slice(0, 30), venue_id: vid, display_name: tag,
      });
      return { email, vid };
    };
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
    try {
      const pend = await mk("pend", "owner", "pending");
      const stfPend = await mk("stfp", "staff", "pending", pend.vid);
      const rej = await mk("rej", "owner", "rejected");
      const dis = await mk("dis", "owner", "disabled");
      const stfDis = await mk("stfd", "staff", "disabled", dis.vid);

      await login(pend.email);
      await expect(page).toHaveURL(/\/na-cekanju$/, { timeout: 30_000 });
      for (const p of ["/panel", "/panel/proizvodi", "/osoblje"]) {
        await page.goto(p);
        await expect(page).toHaveURL(/\/na-cekanju$/);
        await expect(page.getByRole("heading")).toContainText("čeka odobrenje");
      }
      await logout();

      await login(stfPend.email);
      await expect(page).toHaveURL(/\/na-cekanju$/, { timeout: 30_000 });
      await expect(page.getByText("Lokal još nije aktivan. Obratite se vlasniku.")).toBeVisible();
      await page.goto("/osoblje");
      await expect(page).toHaveURL(/\/na-cekanju$/);
      await logout();

      await login(rej.email);
      await expect(page).toHaveURL(/\/odbijen$/, { timeout: 30_000 });
      await page.goto("/panel");
      await expect(page).toHaveURL(/\/odbijen$/);
      await expect(page.getByRole("heading")).toContainText("Zahtjev nije odobren");
      await logout();

      for (const who of [dis.email, stfDis.email]) {
        await login(who);
        await expect(page).toHaveURL(/\/iskljucen$/, { timeout: 30_000 });
        for (const p of ["/panel", "/osoblje"]) {
          await page.goto(p);
          await expect(page).toHaveURL(/\/iskljucen$/);
          await expect(page.getByRole("heading")).toContainText("Lokal je isključen");
        }
        await logout();
      }

      // next=/panel... ne smije pomoći blokiranom korisniku
      await page.goto("/prijava?next=/panel/proizvodi");
      await page.getByLabel("Korisničko ime ili email").fill(dis.email);
      await page.getByLabel("Lozinka").fill(PASSWORD);
      await page.getByRole("button", { name: "Prijavi se" }).click();
      await expect(page).toHaveURL(/\/iskljucen$/, { timeout: 30_000 });
    } finally {
      expect.soft(await collectCleanup(async (step) => {
        for (const id of userIds) await step(admin.from("profiles").delete().eq("id", id));
        for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
        for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      }), "čišćenje test podataka").toEqual([]);
    }
  });
});
