import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { openCategory } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F148: dvije uzastopne porudžbine sa zatvaranjem preko „Zatvori“ (AS-109, AS-110); svježa cijena (AS-106). */
test("test_AS_109_AS_110_AS_106_two_consecutive_orders_closing_with_close_button", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let vid: string | undefined;
  try {
    vid = (await admin.from("venues").insert({ name: `test-e2e-f148 ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single()).data!.id as string;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    const ins = await admin.from("products").insert([
      { venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 },
      { venue_id: vid, category_id: cat, name: "Sok", price: 3.5 },
    ]).select("id,name");
    const espId = ins.data!.find((p) => p.name === "Espresso")!.id as string;
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single()).data!;

    await page.goto(`/m/${t.token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openCategory(page);
    const prod = (n: string) => page.locator('[data-testid="guest-product"]', { hasText: n });

    await prod("Espresso").getByTestId("product-add").click();
    await page.getByTestId("cart-button").click();
    await page.getByTestId("order-submit").click();
    await expect(page.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("cart-close").click(); // zatvaranje dugmetom „Zatvori“

    // AS-106: cijena se promijeni dok je gost na stranici; poslije reload-a korpa pokazuje novu
    await prod("Sok").getByTestId("product-add").click();
    await page.getByTestId("cart-button").click();
    await expect(page.getByTestId("order-confirmation")).toHaveCount(0);
    await expect(page.getByTestId("order-submit")).toBeVisible();
    await page.getByTestId("cart-close").click();
    await admin.from("products").update({ price: 4 }).eq("name", "Sok").eq("venue_id", vid);
    await page.reload();
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openCategory(page);
    await page.getByTestId("cart-button").click();
    await expect(page.getByTestId("cart-total")).toContainText(/4[,.]00/);
    await page.getByTestId("order-submit").click();
    await expect(page.getByTestId("order-number")).toContainText("#2", { timeout: 30_000 });
    await page.getByTestId("cart-close").click();
    expect((await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count).toBe(2);

    // AS-120: proizvod obrisan dok je u korpi — poslije reload-a označen, ne šalje se
    await prod("Espresso").getByTestId("product-add").click();
    await admin.from("products").delete().eq("id", espId);
    await page.reload();
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openCategory(page);
    await page.getByTestId("cart-button").click();
    await expect(page.getByTestId("cart-item-unavailable")).toBeVisible();
    await page.getByTestId("order-submit").click();
    await expect(page.getByTestId("order-error")).toContainText("Espresso");
    await page.getByTestId("cart-remove").click();
    await expect(page.getByTestId("cart-empty")).toBeVisible();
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
