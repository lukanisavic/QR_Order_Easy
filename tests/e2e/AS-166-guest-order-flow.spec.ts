import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, tableToken } from "../helpers/guest-e2e";
import { uniqueSuffix } from "../helpers/live-fixtures";
import { openCategory } from "../helpers/open-category";

/**
 * F087 / AS-166: cijeli tok kroz browser sa dva konteksta: gost poruči -> zaposleni prihvati ->
 * status ide do Posluženo -> gost vidi Posluženo (bez osvježavanja). Test sam pravi i briše svoje podatke.
 */
test("test_AS_166_guest_orders_staff_serves_guest_sees_served", async ({ page, browser }, info) => {
  test.setTimeout(180_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, uniqueSuffix());
  const staffCtx = await browser.newContext();
  try {
    const vid = await fx.venue("order-flow");
    const staffEmail = await fx.user("flow", "staff", vid);
    const cat = await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single();
    expect(cat.error).toBeNull();
    const prod = await admin.from("products").insert({ venue_id: vid, category_id: cat.data!.id, name: "Espresso", price: 1.5 });
    expect(prod.error).toBeNull();
    const token = await tableToken(admin, vid, 1);

    // gost poručuje
    await page.goto(`/m/${token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openCategory(page);
    await page.locator('[data-testid="guest-product"]', { hasText: "Espresso" }).getByTestId("product-add").click();
    await expect(page.getByTestId("cart-count")).toHaveText("1");
    await page.getByTestId("cart-button").click();
    await page.getByTestId("order-submit").click();
    await expect(page.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("order-done").click();
    await page.getByTestId("my-orders-button").click();
    const guestStatus = page.getByTestId("my-order-status");
    await expect(guestStatus).toHaveText("Čeka potvrdu", { timeout: 30_000 });

    // zaposleni vidi porudžbinu i prihvata
    const staff = await staffCtx.newPage();
    await login(staff, staffEmail);
    await expect(staff).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await expect(staff.locator('[data-realtime="connected"]')).toBeAttached({ timeout: 30_000 });
    const card = staff.locator("[data-order-id]");
    await expect(card).toHaveCount(1, { timeout: 30_000 });
    await card.getByTestId("order-accept").click();
    await expect(guestStatus).toHaveText("Prihvaćeno", { timeout: 20_000 });

    // dalje redom do Posluženo; gost prati bez reload-a
    for (const label of ["Priprema se", "Spremno"]) {
      await card.getByTestId("order-advance").click();
      await expect(guestStatus).toHaveText(label, { timeout: 20_000 });
    }
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await card.getByTestId("order-advance").click();
    await expect(guestStatus).toHaveText("Posluženo", { timeout: 20_000 });
    await expect(staff.locator("[data-order-id]")).toHaveCount(0, { timeout: 20_000 });
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F087-order-served-${info.project.name}.png` });

    const r = await admin.from("orders").select("status").eq("venue_id", vid);
    expect(r.data).toEqual([{ status: "served" }]);
  } finally {
    await staffCtx.close();
    await fx.cleanup();
  }
});
