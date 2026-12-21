import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, Fixture, login, suffix, tableToken } from "../helpers/guest-e2e";
import { openCategory } from "../helpers/open-category";

/** Broji pokretanja zvuka (AudioBufferSourceNode.start) da test vidi da je signal stvarno pušten. */
async function countBeeps(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __beeps: number }).__beeps = 0;
    const orig = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a: Parameters<typeof orig>) {
      (window as unknown as { __beeps: number }).__beeps++;
      return orig.apply(this, a);
    };
  });
}
const beeps = (page: Page) => page.evaluate(() => (window as unknown as { __beeps: number }).__beeps);

/** F054: zvuk nove porudžbine na tabu „Stolovi“ (AS-125) i dugme/oznaka zvuka (AS-128); drugi lokal ne zvuči. */
test("test_AS_125_AS_128_new_order_beeps_on_tables_tab_and_sound_button_shows_state", async ({ browser }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const staffCtx = await browser.newContext();
  const otherCtx = await browser.newContext();
  const guestCtx = await browser.newContext();
  try {
    const vid = await fx.venue("A");
    const vid2 = await fx.venue("B");
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    await admin.from("products").insert([{ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 }]);
    const token = await tableToken(admin, vid, 4);
    const staffEmail = await fx.user("st", "staff", vid);
    const otherEmail = await fx.user("ot", "staff", vid2);

    const staff = await staffCtx.newPage();
    await countBeeps(staff);
    await login(staff, staffEmail);
    await expect(staff).toHaveURL(/\/osoblje$/, { timeout: 30_000 });

    // AS-128: prije klika jasno piše da zvuk nije aktivan, uz dugme
    const status = staff.getByTestId("sound-status");
    await expect(status).toHaveAttribute("data-sound", "off", { timeout: 30_000 });
    await expect(status).toContainText("Zvuk nije aktivan");
    await staff.getByRole("button", { name: "Uključi zvuk" }).click();
    await expect(status).toHaveAttribute("data-sound", "on", { timeout: 10_000 });
    await expect.poll(() => beeps(staff)).toBe(1); // probni zvuk

    // prelazak na „Stolovi“ ne gasi zvuk (nema punog učitavanja)
    const navs = await staff.evaluate(() => performance.getEntriesByType("navigation").length);
    await staff.getByTestId("staff-nav").getByRole("link", { name: "Stolovi" }).click();
    await expect(staff).toHaveURL(/\/osoblje\/stolovi$/);
    expect(await staff.evaluate(() => performance.getEntriesByType("navigation").length)).toBe(navs);
    await expect(staff.getByTestId("sound-status")).toHaveAttribute("data-sound", "on");
    // F167: čekamo stvarno stanje veze (data-realtime) umjesto fiksne pauze; kratko poravnanje za postgres_changes poslije SUBSCRIBED
    await expect(staff.locator('[data-realtime="connected"]')).toBeAttached({ timeout: 30_000 });
    await staff.waitForTimeout(750);

    const other = await otherCtx.newPage();
    await countBeeps(other);
    await login(other, otherEmail);
    await expect(other).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await other.getByRole("button", { name: "Uključi zvuk" }).click();
    await expect.poll(() => beeps(other)).toBe(1);

    const guest = await guestCtx.newPage();
    await guest.goto(`/m/${token}`);
    await expect(guest.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openCategory(guest);
    const esp = guest.locator('[data-testid="guest-product"]', { hasText: "Espresso" });
    await expect(async () => {
      await esp.getByTestId("product-add").click();
      await expect(guest.getByTestId("cart-count")).toHaveText("1", { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await guest.getByTestId("cart-button").click();
    await guest.getByTestId("order-submit").click();
    await expect(guest.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
    const t0 = Date.now();

    // AS-125: signal stiže < 2 s iako je zaposleni na tabu „Stolovi“
    await expect.poll(() => beeps(staff), { timeout: 2_000 }).toBe(2);
    expect(Date.now() - t0).toBeLessThan(2_000);
    await staff.waitForTimeout(2_000);
    expect(await beeps(staff), "samo jedan signal za jednu porudžbinu").toBe(2);
    expect(await beeps(other), "drugi lokal ne zvuči").toBe(1);

    // osvježavanje: zatečena porudžbina ne zvuči, a zvuk je ponovo označen kao neaktivan
    await staff.reload();
    await expect(staff.getByTestId("sound-status")).toHaveAttribute("data-sound", "off", { timeout: 30_000 });
    await staff.waitForTimeout(1_500);
    expect(await beeps(staff)).toBe(0);
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await staff.screenshot({ path: "missions/20261212-224210/handoffs/evidence/F054-sound-off.png" });
  } finally {
    await staffCtx.close();
    await otherCtx.close();
    await guestCtx.close();
    await fx.cleanup();
  }
});
