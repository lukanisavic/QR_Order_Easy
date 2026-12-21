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

/** F094: gost upiše opštu napomenu (AS-174); osoblje je uživo vidi uz porudžbinu, odvojeno od napomene na stavci (AS-175). */
test("test_AS_174_AS_175_guest_order_note_reaches_staff_live_separate_from_item_note", async ({ browser }, info) => {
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
    await openCategory(guest);
    await addEspresso(guest);
    await guest.getByTestId("cart-button").click();

    // forma: više od 200 znakova se ne da, brojač je jasan
    const noteInput = guest.getByTestId("order-note-input");
    await noteInput.fill("a".repeat(250));
    await expect(noteInput).toHaveValue("a".repeat(200));
    await expect(guest.getByTestId("order-note-counter")).toHaveText("200/200");

    const longWord = "W".repeat(70);
    const generalNote = `<b>podebljano</b> za terasu ${longWord}`;
    await noteInput.fill(generalNote);
    await guest.locator('[data-testid="cart-item"]', { hasText: "Espresso" }).getByTestId("cart-item-note-input").fill("bez šećera");
    await guest.getByTestId("order-submit").click();
    await expect(guest.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });

    const card = staff.getByTestId("order-card");
    await expect(card).toHaveCount(1, { timeout: 5_000 });
    // opšta napomena na svom mjestu, kao običan tekst (bez HTML-a)
    await expect(card.getByTestId("order-note")).toContainText(generalNote);
    await expect(card.getByTestId("order-note").locator("b")).toHaveCount(0);
    // napomena stavke odvojeno
    await expect(card.getByTestId("item-note")).toHaveText("bez šećera");
    await expect(card.getByTestId("order-item").getByTestId("order-note")).toHaveCount(0);
    // duga riječ ne širi karticu ni stranicu
    const overflow = await card.evaluate((el) => ({ card: el.scrollWidth - el.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
    expect(overflow.card).toBeLessThanOrEqual(0);
    expect(overflow.page).toBeLessThanOrEqual(0);
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await staff.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F094-order-note-${info.project.name}.png` });

    // druga porudžbina bez napomene: nema praznog polja za napomenu
    await guest.reload();
    await openCategory(guest);
    await addEspresso(guest);
    await guest.getByTestId("cart-button").click();
    await expect(guest.getByTestId("order-note-input")).toHaveValue("");
    await guest.getByTestId("order-submit").click();
    await expect(guest.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
    await expect(card).toHaveCount(2, { timeout: 5_000 });
    const noNote = card.filter({ hasNot: staff.getByTestId("order-note") });
    await expect(noNote).toHaveCount(1);
    await expect(noNote.getByTestId("item-note")).toHaveCount(0);
  } finally {
    await staffCtx.close();
    await guestCtx.close();
    await fx.cleanup();
  }
});
