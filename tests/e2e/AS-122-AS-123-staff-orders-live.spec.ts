import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, suffix, tableToken } from "../helpers/guest-e2e";
import { openCategory } from "../helpers/open-category";

/** F052: nova porudžbina stiže u panel osoblja < 2 s bez osvježavanja (AS-122) sa svim podacima (AS-123); drugi lokal ne vidi ništa. */
test("test_AS_122_AS_123_new_order_appears_live_with_details_and_other_venue_sees_nothing", async ({ browser }, info) => {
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
    await admin.from("products").insert([
      { venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 },
      { venue_id: vid, category_id: cat, name: "Sok", price: 3.5 },
    ]);
    const token = await tableToken(admin, vid, 7);
    const staffEmail = await fx.user("st", "staff", vid);
    const otherEmail = await fx.user("ot", "staff", vid2);

    const staff = await staffCtx.newPage();
    await login(staff, staffEmail);
    await expect(staff).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await expect(staff.getByTestId("staff-empty")).toBeVisible({ timeout: 30_000 });
    const other = await otherCtx.newPage();
    await login(other, otherEmail);
    await expect(other).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await expect(other.getByTestId("staff-empty")).toBeVisible({ timeout: 30_000 });
    // pretplata mora biti aktivna prije slanja (prva se učitava lista pa se spaja kanal)
    // F167/F205: čekamo stvarno stanje veze (data-realtime); „connected“ znači da su postgres_changes potvrđene, bez pauze
    await expect(staff.locator('[data-realtime="connected"]')).toBeAttached({ timeout: 30_000 });
    // AS-122: oznaka na `window` nestaje ako se stranica ikako ponovo učita
    await staff.evaluate(() => Object.assign(window, { noReloadMarker: true }));

    const guest = await guestCtx.newPage();
    await guest.goto("about:blank");
    await guest.goto(`/m/${token}`);
    await expect(guest.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openCategory(guest);
    const esp = guest.locator('[data-testid="guest-product"]', { hasText: "Espresso" });
    await expect(async () => {
      await esp.getByTestId("product-add").click();
      await expect(guest.getByTestId("cart-count")).toHaveText("1", { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await esp.getByTestId("product-add").click();
    await guest.locator('[data-testid="guest-product"]', { hasText: "Sok" }).getByTestId("product-add").click();
    await guest.getByTestId("cart-button").click();
    await guest.locator('[data-testid="cart-item"]', { hasText: "Espresso" }).getByTestId("cart-item-note-input").fill("bez šećera");
    await guest.getByTestId("order-note-input").fill("Žurimo, hvala");
    await guest.getByTestId("order-submit").click();
    await expect(guest.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
    const t0 = Date.now();

    const card = staff.getByTestId("order-card");
    await expect(card).toHaveCount(1, { timeout: 2_000 });
    const elapsed = Date.now() - t0;
    expect(elapsed, "vrijeme od potvrde gostu do kartice").toBeLessThan(2_000);

    // AS-122: bez osvježavanja stranice
    expect(await staff.evaluate(() => (window as { noReloadMarker?: boolean }).noReloadMarker), "stranica je ponovo učitana").toBe(true);
    // AS-123
    await expect(card.getByTestId("order-table")).toHaveText("Sto 7");
    const lines = (await card.getByTestId("order-item").allTextContents()).join("|");
    expect(lines).toContain("2× Espresso");
    expect(lines).toContain("bez šećera");
    expect(lines).toContain("1× Sok");
    await expect(card.getByTestId("order-note")).toContainText("Žurimo, hvala");
    await expect(card.getByTestId("order-total")).toContainText(/6,50\s€/);
    // odjava ostaje dostupna uz porudžbine
    await expect(staff.getByRole("button", { name: "Odjavi se" })).toBeVisible();
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await staff.screenshot({ path: "missions/20261212-224210/handoffs/evidence/F052-staff-orders.png" });

    // zaposleni drugog lokala ne vidi ništa, ni poslije osvježavanja
    await expect(other.getByTestId("order-card")).toHaveCount(0);
    await other.reload();
    await expect(other.getByTestId("staff-empty")).toBeVisible({ timeout: 30_000 });
    await expect(other.getByTestId("order-card")).toHaveCount(0);

    // osvježavanje stranice osoblja: kartica ostaje, bez duplikata
    await staff.reload();
    await expect(staff.getByTestId("order-card")).toHaveCount(1, { timeout: 30_000 });
  } finally {
    await staffCtx.close();
    await otherCtx.close();
    await guestCtx.close();
    await fx.cleanup();
  }
});
