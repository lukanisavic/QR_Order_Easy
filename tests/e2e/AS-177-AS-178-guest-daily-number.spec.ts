import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, Fixture, login, openGuest, suffix, tableToken } from "../helpers/guest-e2e";
import { openCategory } from "../helpers/open-category";

async function addEspresso(guest: Page) {
  const esp = guest.locator('[data-testid="guest-product"]', { hasText: "Espresso" });
  await expect(async () => {
    await esp.getByTestId("product-add").click();
    await expect(guest.getByTestId("cart-count")).toHaveText("1", { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

/** F096: gost (potvrda i „Moje porudžbine“) i osoblje vide isti redni broj u obliku „#N“ (AS-177, AS-178). */
test("test_AS_177_AS_178_guest_and_staff_see_same_hash_number", async ({ browser }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const staffCtx = await browser.newContext();
  const guestCtx = await browser.newContext();
  try {
    const vid = await fx.venue("A");
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 });
    const token = await tableToken(admin, vid, 4);
    const staffEmail = await fx.user("st", "staff", vid);

    const staff = await staffCtx.newPage();
    await login(staff, staffEmail);
    await expect(staff).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await expect(staff.getByTestId("staff-empty")).toBeVisible({ timeout: 30_000 });
    // F167: čekamo stvarno stanje veze (data-realtime) umjesto fiksne pauze; kratko poravnanje za postgres_changes poslije SUBSCRIBED
    await expect(staff.locator('[data-realtime="connected"]')).toBeAttached({ timeout: 30_000 });
    await staff.waitForTimeout(750);

    const guest = await guestCtx.newPage();
    await openGuest(guest, token);
    await expect(guest.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    for (const n of [1, 2]) {
      await openCategory(guest);
      await addEspresso(guest);
      await guest.getByTestId("cart-button").click();
      await guest.getByTestId("order-submit").click();
      await expect(guest.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
      await expect(guest.getByTestId("order-number")).toContainText(new RegExp(`#${n}$`));
      await expect(staff.getByTestId("order-card")).toHaveCount(n, { timeout: 10_000 });
      await expect(staff.getByTestId("order-card").filter({ hasText: `#${n}` }).getByTestId("order-number")).toHaveText(`#${n}`);
      await guest.reload();
      await expect(guest.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    }

    await guest.getByTestId("my-orders-button").click();
    await expect(guest.getByTestId("my-order")).toHaveCount(2, { timeout: 30_000 });
    await expect(guest.getByTestId("my-order-number")).toHaveText(["#2", "#1"]);
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await staff.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F096-daily-number-${info.project.name}.png` });
  } finally {
    await staffCtx.close();
    await guestCtx.close();
    await fx.cleanup();
  }
});
