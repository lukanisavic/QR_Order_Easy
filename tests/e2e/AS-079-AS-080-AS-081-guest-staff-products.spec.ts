import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, openGuest, suffix, tableToken } from "../helpers/guest-e2e";
import type { Locator } from "@playwright/test";
import { openCategory } from "../helpers/open-category";

/** Klik se ponavlja dok React ne hidrira stranicu (prije toga klik ne radi ništa); stanje se mijenja odmah. */
async function toggleUntil(row: Locator, state: string) {
  await expect(async () => {
    if ((await row.getByTestId("staff-product-state").innerText()) !== state) await row.getByTestId("staff-product-toggle").click({ timeout: 2_000 });
    await expect(row.getByTestId("staff-product-state")).toHaveText(state, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

/**
 * F061: zaposleni označava proizvod „trenutno nema“ (AS-079) i vraća ga (AS-080) kroz pravi panel;
 * gost to vidi nakon osvježavanja, ne može ga dodati, a slanje već dodatog je odbijeno. Zaposleni ne mijenja ništa drugo (AS-081).
 */
test("test_AS_079_AS_080_staff_marks_product_out_guest_cannot_add_then_staff_puts_it_back", async ({ browser }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const staffCtx = await browser.newContext();
  const guestCtx = await browser.newContext();
  try {
    const vidA = await fx.venue("A");
    const vidB = await fx.venue("B");
    const email = await fx.user("sa", "staff", vidA);
    const catA = (await admin.from("categories").insert({ venue_id: vidA, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    const catA2 = (await admin.from("categories").insert({ venue_id: vidA, name: "Hrana", position: 2 }).select("id").single()).data!.id as string;
    const catB = (await admin.from("categories").insert({ venue_id: vidB, name: "Tuđa", position: 1 }).select("id").single()).data!.id as string;
    const ins = await admin.from("products").insert([
      { venue_id: vidA, category_id: catA, name: "Sok", price: 3.5, position: 1, is_hidden: false, is_unavailable: false },
      { venue_id: vidA, category_id: catA, name: "Espresso", price: 1.5, position: 2, is_hidden: false, is_unavailable: false },
      { venue_id: vidA, category_id: catA2, name: "Ćevapi", price: 8, position: 1, is_hidden: false, is_unavailable: false },
      { venue_id: vidA, category_id: catA, name: "Skriveno", price: 9, position: 3, is_hidden: true, is_unavailable: false },
    ]).select("id,name");
    expect(ins.error).toBeNull();
    const sokId = ins.data!.find((p) => p.name === "Sok")!.id as string;
    const otherId = (await admin.from("products").insert({ venue_id: vidB, category_id: catB, name: "Tuđi sok", price: 1 }).select("id").single()).data!.id as string;
    const token = await tableToken(admin, vidA);

    // gost ubaci Sok u korpu prije nego što ga zaposleni označi
    const guest = await guestCtx.newPage();
    await openGuest(guest, token);
    await expect(guest.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openCategory(guest, "Pića");
    const sok = guest.locator('[data-testid="guest-product"]', { hasText: "Sok" });
    await sok.getByTestId("product-add").click();
    await expect(guest.getByTestId("cart-count")).toHaveText("1");

    // zaposleni: lista grupisana po kategorijama, pretraga, označi da nema
    const staff = await staffCtx.newPage();
    await login(staff, email);
    await expect(staff).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await staff.getByRole("link", { name: "Proizvodi" }).click();
    await expect(staff).toHaveURL(/\/osoblje\/proizvodi$/, { timeout: 30_000 });
    await expect(staff.getByTestId("staff-product")).toHaveCount(3, { timeout: 30_000 });
    await expect(staff.getByTestId("products-category")).toHaveText(["Pića", "Hrana"]);
    await expect(staff.getByText("Skriveno")).toHaveCount(0);
    await expect(staff.getByText("Tuđi sok")).toHaveCount(0);
    await staff.getByLabel("Pretraži proizvode").fill("CEVAPI");
    await expect(staff.getByTestId("staff-product")).toHaveCount(1);
    await staff.getByLabel("Pretraži proizvode").fill("");
    const row = staff.locator(`[data-product-id="${sokId}"]`);
    await expect(row.getByTestId("staff-product-state")).toHaveText("Ima");
    await toggleUntil(row, "Trenutno nema");
    await expect.poll(async () => (await admin.from("products").select("is_unavailable").eq("id", sokId).single()).data?.is_unavailable, { timeout: 15_000 }).toBe(true);
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await staff.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F061-products-${info.project.name}.png` });

    // gost: slanje već dodatog je odbijeno jasnom porukom
    await guest.getByTestId("cart-button").click();
    await guest.getByTestId("order-submit").click();
    await expect(guest.getByTestId("order-error")).toContainText("Sok", { timeout: 30_000 });
    expect((await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vidA)).count).toBe(0);

    // gost poslije osvježavanja vidi „trenutno nema“ bez dugmeta za dodavanje
    await openGuest(guest, token);
    await openCategory(guest, "Pića");
    const sok2 = guest.locator('[data-testid="guest-product"]', { hasText: "Sok" });
    await expect(sok2.getByTestId("product-unavailable")).toBeVisible({ timeout: 30_000 });
    await expect(sok2.getByTestId("product-add")).toHaveCount(0);

    // AS-080: zaposleni vraća proizvod, gost ga opet može dodati
    await toggleUntil(row, "Ima");
    await expect.poll(async () => (await admin.from("products").select("is_unavailable").eq("id", sokId).single()).data?.is_unavailable, { timeout: 15_000 }).toBe(false);
    await openGuest(guest, token);
    await openCategory(guest, "Pića");
    const sok3 = guest.locator('[data-testid="guest-product"]', { hasText: "Sok" });
    await expect(sok3.getByTestId("product-add")).toBeVisible({ timeout: 30_000 });
    await expect(sok3.getByTestId("product-unavailable")).toHaveCount(0);

    // povratak na ekran pokazuje svježe stanje (promjena napravljena drugdje)
    await admin.from("products").update({ is_unavailable: true }).eq("id", sokId);
    await staff.getByRole("link", { name: "Stolovi" }).click();
    await expect(staff.getByTestId("tables-grid")).toBeVisible({ timeout: 30_000 });
    await staff.getByRole("link", { name: "Proizvodi" }).click();
    await expect(row.getByTestId("staff-product-state")).toHaveText("Trenutno nema", { timeout: 15_000 });

    // nuspojave: ništa drugo nije izmijenjeno, tuđi lokal netaknut
    const after = (await admin.from("products").select("id,name,price,is_hidden,category_id,position").eq("venue_id", vidA).order("name")).data!;
    expect(after.map((p) => p.name)).toEqual(["Espresso", "Skriveno", "Sok", "Ćevapi"].sort((a, b) => a.localeCompare(b)));
    expect(Number(after.find((p) => p.name === "Sok")!.price)).toBe(3.5);
    expect((await admin.from("products").select("is_unavailable").eq("id", otherId).single()).data?.is_unavailable).toBe(false);
  } finally {
    await staffCtx.close();
    await guestCtx.close();
    await fx.cleanup();
  }
});
