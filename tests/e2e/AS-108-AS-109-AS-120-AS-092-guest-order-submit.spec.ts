import { mkdir } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { openCategory } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F046: gost šalje porudžbinu (AS-109), nedostupan proizvod (AS-120), neaktivan sto (AS-092), bez plaćanja (AS-118). */
test("test_AS_108_AS_109_AS_118_AS_120_AS_092_guest_order_submit_flow", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let vid: string | undefined;
  try {
    vid = (await admin.from("venues").insert({ name: `test-e2e-f46 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single()).data!.id as string;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    const ins = await admin.from("products").insert([
      { venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 },
      { venue_id: vid, category_id: cat, name: "Sok", price: 3.5 },
    ]).select("id,name");
    const sokId = ins.data!.find((p) => p.name === "Sok")!.id as string;
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id,token").single()).data!;

    await page.goto(`/m/${t.token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });

    // AS-108: prazna korpa nema dugme za slanje
    await page.getByTestId("cart-button").click();
    await expect(page.getByTestId("cart-empty")).toBeVisible();
    await expect(page.getByTestId("order-submit")).toHaveCount(0);
    await page.getByTestId("cart-close").click();

    await openCategory(page);
    const esp = page.locator('[data-testid="guest-product"]', { hasText: "Espresso" });
    await esp.getByTestId("product-add").click();
    await esp.getByTestId("product-add").click();
    await page.locator('[data-testid="guest-product"]', { hasText: "Sok" }).getByTestId("product-add").click();
    await page.getByTestId("cart-button").click();
    await page.locator('[data-testid="cart-item"]', { hasText: "Espresso" }).getByTestId("cart-item-note-input").fill("bez šećera");
    await expect(page.getByTestId("cart-panel")).not.toContainText(/plaćanj|kartic|gotovin/i); // AS-118

    // AS-120: Sok postaje nedostupan u međuvremenu
    await admin.from("products").update({ is_unavailable: true }).eq("id", sokId);
    await page.getByTestId("order-submit").click();
    await expect(page.getByTestId("order-error")).toContainText("Sok", { timeout: 30_000 });
    await expect(page.getByTestId("cart-count")).toHaveText("3");

    // Uklanja nedostupan proizvod i šalje
    await page.locator('[data-testid="cart-item"]', { hasText: "Sok" }).getByTestId("cart-remove").click();
    await page.getByTestId("order-submit").click();
    await expect(page.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("order-number")).toContainText("#1");
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F046-order-confirmation-${info.project.name}.png` });
    await page.getByTestId("order-done").click();
    await expect(page.getByTestId("cart-count")).toHaveText("0"); // AS-109 korpa prazna

    const o = (await admin.from("orders").select("id,table_name,status").eq("venue_id", vid)).data!;
    expect(o).toHaveLength(1);
    expect(o[0]).toMatchObject({ table_name: "Sto 1", status: "pending" });
    const items = (await admin.from("order_items").select("name_snapshot,price_snapshot,quantity,note").eq("order_id", o[0].id)).data!;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ name_snapshot: "Espresso", quantity: 2, note: "bez šećera" });
    expect(Number(items[0].price_snapshot)).toBe(1.5);

    // AS-092: sto deaktiviran dok je gost na stranici — server odbija
    await page.locator('[data-testid="guest-product"]', { hasText: "Espresso" }).getByTestId("product-add").click();
    await admin.from("tables").update({ is_active: false }).eq("id", t.id);
    await page.getByTestId("cart-button").click();
    await page.getByTestId("order-submit").click();
    await expect(page.getByTestId("order-error")).toBeVisible({ timeout: 30_000 });
    expect((await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count).toBe(1);
  } finally {
    expect.soft(await collectCleanup(async (step) => {
      if (vid) {
        await step(admin.from("orders").delete().eq("venue_id", vid));
        await step(admin.from("products").delete().eq("venue_id", vid));
        await step(admin.from("tables").delete().eq("venue_id", vid));
        await step(admin.from("categories").delete().eq("venue_id", vid));
        await step(admin.from("venues").delete().eq("id", vid));
      }
    }), "čišćenje test podataka").toEqual([]);
  }
});
