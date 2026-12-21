import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, suffix } from "../helpers/guest-e2e";

const setTrial = (admin: ReturnType<typeof adminClient>, id: string, days: number) =>
  admin.from("venues").update({ trial_ends_at: new Date(Date.now() + 86_400_000 * days + 3_600_000).toISOString() }).eq("id", id);

/** F066: vlasnik vidi preostale dane probe, upozorenje od 7 dana i da istekla proba ne gasi lokal. */
test("test_AS_158_AS_159_AS_160_owner_sees_trial_days_warning_and_expired_venue_keeps_working", async ({ browser }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const ctx = await browser.newContext(info.project.name === "pixel-7" ? { viewport: { width: 375, height: 800 } } : {});
  try {
    const vid = await fx.venue("A");
    const email = await fx.user("own", "owner", vid);
    const page = await ctx.newPage();
    await login(page, email);
    await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
    // 20 dana: vidi dane, nema upozorenja
    await expect(page.getByTestId("trial-days-left")).toContainText(/preostalo je 2[01] dana|preostalo je 20/, { timeout: 30_000 });
    await expect(page.getByTestId("trial-warning")).toHaveCount(0);
    // 3 dana: upozorenje
    await setTrial(admin, vid, 3);
    await page.reload();
    await expect(page.getByTestId("trial-warning")).toBeVisible({ timeout: 30_000 });
    // istekla: poruka, a panel i dalje radi
    await setTrial(admin, vid, -5);
    await page.goto("/panel/proizvodi");
    await expect(page.getByTestId("trial-banner")).toHaveAttribute("data-state", "expired", { timeout: 30_000 });
    await expect(page).toHaveURL(/\/panel\/proizvodi$/);
    expect((await admin.from("venues").select("status").eq("id", vid).single()).data?.status).toBe("trial");
  } finally {
    await ctx.close();
    await fx.cleanup();
  }
});
