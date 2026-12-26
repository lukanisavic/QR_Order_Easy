import { mkdir } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { openCategory } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F048: gost vidi promjenu statusa bez osvježavanja (AS-111) i „Odbijeno“ + razlog (AS-112). */
test("test_AS_111_AS_112_guest_order_status_live_flow", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let vid: string | undefined;
  try {
    vid = (await admin.from("venues").insert({ name: `test-e2e-f48 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single()).data!.id as string;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    await admin.from("products").insert([{ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 }]);
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single()).data!;

    await page.goto(`/m/${t.token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openCategory(page);
    await page.locator('[data-testid="guest-product"]', { hasText: "Espresso" }).getByTestId("product-add").click();
    await expect(page.getByTestId("cart-count")).toHaveText("1");
    await page.getByTestId("cart-button").click();
    await page.getByTestId("order-submit").click();
    await expect(page.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("order-done").click();

    await page.getByTestId("my-orders-button").click();
    await expect(page.getByTestId("my-order-status")).toHaveText("Čeka potvrdu", { timeout: 30_000 });

    // Osoblje prihvata -> gost vidi bez reload-a (AS-111)
    await admin.from("orders").update({ status: "accepted" }).eq("venue_id", vid);
    await expect(page.getByTestId("my-order-status")).toHaveText("Prihvaćeno", { timeout: 20_000 });

    // Osoblje odbija sa razlogom (AS-112)
    await admin.from("orders").update({ status: "rejected", reject_reason: "Nema više kafe", rejected_at: new Date().toISOString() }).eq("venue_id", vid);
    await expect(page.getByTestId("my-order-status")).toHaveText("Odbijeno", { timeout: 20_000 });
    await expect(page.getByTestId("my-order-reject")).toContainText("Nema više kafe");
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F048-order-rejected-${info.project.name}.png` });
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
