import { mkdir } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { openCategory } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F047: dodatna porudžbina (AS-110), „Moje porudžbine“ samo sa ovog uređaja (AS-113), bez čitanja tuđih (AS-060). */
test("test_AS_110_AS_113_AS_060_guest_device_orders_flow", async ({ page, browser }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let vid: string | undefined;
  try {
    vid = (await admin.from("venues").insert({ name: `test-e2e-f47 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single()).data!.id as string;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    await admin.from("products").insert([
      { venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 },
      { venue_id: vid, category_id: cat, name: "Sok", price: 3.5 },
    ]);
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single()).data!;

    await page.goto(`/m/${t.token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });

    // Prazno stanje prije prve porudžbine
    await page.getByTestId("my-orders-button").click();
    await expect(page.getByTestId("my-orders-empty")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("my-orders-order").click();

    await openCategory(page);
    const send = async (name: string) => {
      await page.locator('[data-testid="guest-product"]', { hasText: name }).getByTestId("product-add").click();
      await expect(page.getByTestId("cart-count")).toHaveText("1");
      await page.getByTestId("cart-button").click();
      await page.getByTestId("order-submit").click();
      await expect(page.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
    };
    await send("Espresso");
    await expect(page.getByTestId("order-number")).toContainText("#1");
    await page.getByTestId("order-done").click();
    // AS-110: odmah nova porudžbina za isti sto
    await send("Sok");
    await expect(page.getByTestId("order-number")).toContainText("#2");
    await page.getByTestId("order-done").click();

    // Porudžbina drugog gosta (drugi uređaj) istog stola
    const other = await browser.newContext();
    const op = await other.newPage();
    await op.goto(`/m/${t.token}`);
    await expect(op.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openCategory(op);
    // klik se ponavlja dok React ne hidrira stranicu (novi kontekst, dev server)
    await expect(async () => {
      await op.locator('[data-testid="guest-product"]', { hasText: "Sok" }).getByTestId("product-add").click();
      await expect(op.getByTestId("cart-count")).toHaveText("1", { timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await op.getByTestId("cart-button").click();
    await op.getByTestId("order-submit").click();
    await expect(op.getByTestId("order-number")).toContainText("#3", { timeout: 30_000 });
    await other.close();

    // AS-113: moj uređaj vidi samo svoje dvije
    await page.getByTestId("my-orders-button").click();
    await expect(page.getByTestId("my-order")).toHaveCount(2, { timeout: 30_000 });
    const nums = await page.getByTestId("my-order-number").allTextContents();
    expect(nums.sort()).toEqual(["#1", "#2"]);
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F047-my-orders-${info.project.name}.png` });
    expect((await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count).toBe(3);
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
