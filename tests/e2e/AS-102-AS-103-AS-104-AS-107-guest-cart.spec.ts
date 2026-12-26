import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { openCategory } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F044: korpa gosta — dodaj (AS-102), količina (AS-103), ukloni (AS-104), osvježavanje (AS-107). */
test("test_AS_102_AS_103_AS_104_AS_107_guest_cart_flow", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let vid: string | undefined;
  try {
    const v = await admin.from("venues").insert({ name: `test-e2e-f44 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
    vid = v.data!.id as string;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    await admin.from("products").insert([
      { venue_id: vid, category_id: cat, name: "Espresso", description: null, price: 1.5, is_hidden: false, is_unavailable: false },
      { venue_id: vid, category_id: cat, name: "Sok", description: null, price: 3.5, is_hidden: false, is_unavailable: false },
    ]);
    const token = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single()).data!.token as string;

    await page.goto(`/m/${token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openCategory(page);
    await expect(page.getByTestId("cart-count")).toHaveText("0");
    const esp = page.locator('[data-testid="guest-product"]', { hasText: "Espresso" });
    await esp.getByTestId("product-add").click();
    await expect(page.getByTestId("cart-count")).toHaveText("1");
    await page.locator('[data-testid="guest-product"]', { hasText: "Sok" }).getByTestId("product-add").click();
    await expect(page.getByTestId("cart-count")).toHaveText("2");

    await page.getByTestId("cart-button").click();
    const item = page.locator('[data-testid="cart-item"]', { hasText: "Espresso" });
    await item.getByTestId("cart-increase").click();
    await expect(item.getByTestId("cart-item-qty")).toHaveText("2");
    await page.getByTestId("cart-close").click();
    await expect(page.getByTestId("cart-count")).toHaveText("3");

    await page.reload();
    await expect(page.getByTestId("cart-count")).toHaveText("3");

    await page.getByTestId("cart-button").click();
    await page.locator('[data-testid="cart-item"]', { hasText: "Sok" }).getByTestId("cart-remove").click();
    await expect(page.getByTestId("cart-item")).toHaveCount(1);
    await expect(page.getByTestId("cart-count")).toHaveText("2");
  } finally {
    expect.soft(await collectCleanup(async (step) => {
      if (vid) {
        await step(admin.from("products").delete().eq("venue_id", vid));
        await step(admin.from("tables").delete().eq("venue_id", vid));
        await step(admin.from("categories").delete().eq("venue_id", vid));
        await step(admin.from("venues").delete().eq("id", vid));
      }
    }), "čišćenje test podataka").toEqual([]);
  }
});
