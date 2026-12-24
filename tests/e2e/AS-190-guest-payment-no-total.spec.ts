import { mkdir } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, Fixture, login, openGuest, suffix, tableToken } from "../helpers/guest-e2e";
import { openCategory } from "../helpers/open-category";
import { AMOUNT_RE } from "../helpers/amount-regex";

async function addEspresso(guest: Page) {
  const esp = guest.locator('[data-testid="guest-product"]', { hasText: "Espresso" });
  await expect(async () => {
    await esp.getByTestId("product-add").click();
    await expect(guest.getByTestId("cart-count")).toHaveText("1", { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

/** F164: gost naruči, osoblje posluži, gost zatraži plaćanje: osoblje vidi sto i način plaćanja, bez ikakvog iznosa (AS-190). */
// F167: isti tok i za karticu i za gotovinu (gotovina je ranije bila pokrivena samo jediničnim testom).
const METHODS = [
  { id: "pay-card", name: "card", label: "Plaćanje karticom" },
  { id: "pay-cash", name: "cash", label: "Plaćanje gotovinom" },
] as const;

for (const method of METHODS) test(`test_AS_190_guest_asks_to_pay_${method.name}_staff_sees_table_and_method_without_any_amount`, async ({ browser }, info) => {
  test.setTimeout(300_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const staffCtx = await browser.newContext(info.project.name === "pixel-7" ? { viewport: { width: 375, height: 800 } } : {});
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
    await openCategory(guest);
    await addEspresso(guest);
    await guest.getByTestId("cart-button").click();
    await guest.getByTestId("order-submit").click();
    await expect(guest.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
    const card = staff.getByTestId("order-card").filter({ hasText: "#1" });
    await expect(card).toHaveCount(1, { timeout: 10_000 });
    await card.getByTestId("order-accept").click();
    for (let i = 0; i < 3; i++) await card.getByTestId("order-advance").click();
    await expect(staff.getByTestId("order-card").filter({ hasText: "#1" })).toHaveCount(0, { timeout: 15_000 });
    await guest.reload();
    await expect(guest.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });

    await guest.getByTestId("want-to-pay").click();
    await guest.getByTestId(method.id).click();
    await expect(guest.getByTestId("service-confirmation")).toHaveText("Zahtjev za plaćanje je poslat ✓", { timeout: 30_000 });
    const req = staff.getByTestId("service-request-card");
    await expect(req).toHaveCount(1, { timeout: 15_000 });
    await expect(req.getByTestId("request-table")).toHaveText("Sto 4");
    await expect(req.getByTestId("request-kind")).toHaveText(method.label);
    await expect(req.getByTestId("request-resolve")).toBeVisible();
    await expect(req).not.toContainText("€");
    await expect(req).not.toContainText(AMOUNT_RE);
    await expect(staff.getByTestId("request-total")).toHaveCount(0);
    await expect(staff.getByTestId("request-unserved")).toHaveCount(0);
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await staff.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F164-payment-no-total-${method.name}-${info.project.name}.png` });
  } finally {
    await staffCtx.close();
    await guestCtx.close();
    await fx.cleanup();
  }
});
