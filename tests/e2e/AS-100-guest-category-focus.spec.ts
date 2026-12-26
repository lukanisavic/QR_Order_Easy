import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { openCategory } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F162 (AS-100): fokus pri otvaranju/povratku iz kategorije i istorija poslije osvježavanja. */
test("test_AS_100_guest_category_focus_and_history_after_reload", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let vid: string | undefined;
  try {
    vid = (await admin.from("venues").insert({ name: `test-e2e-f162 Fokus ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single()).data!.id as string;
    const pica = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    const hrana = (await admin.from("categories").insert({ venue_id: vid, name: "Hrana", position: 2 }).select("id").single()).data!.id as string;
    await admin.from("products").insert([
      { venue_id: vid, category_id: pica, name: "Kafa", price: 2, position: 1 },
      { venue_id: vid, category_id: hrana, name: "Pita", price: 4, position: 1 },
    ]);
    const token = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single()).data!.token as string;

    await page.goto(`/m/${token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    // prvo učitavanje ne pomjera fokus na karticu ni naslov
    await expect(page.locator("[data-testid=guest-category]:focus")).toHaveCount(0);

    await openCategory(page, "Hrana");
    await expect(page.getByTestId("selected-category-name")).toBeFocused();

    // dugme nazad vraća fokus na karticu iz koje se došlo
    await page.getByTestId("category-back").click();
    await expect(page.getByTestId("guest-category").filter({ hasText: "Hrana" })).toBeFocused();

    // osvježavanje unutar kategorije vraća istu kategoriju, bez pomjeranja fokusa
    await openCategory(page, "Pića");
    await page.reload();
    await expect(page.getByTestId("category-products")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("product-name")).toHaveText(["Kafa"]);
    await expect(page.getByTestId("selected-category-name")).not.toBeFocused();

    // prvo „nazad“ poslije osvježavanja odmah vraća na kartice
    await page.goBack();
    await expect(page.getByTestId("guest-category")).toHaveCount(2);
    await expect(page.getByTestId("guest-category").filter({ hasText: "Pića" })).toBeFocused();

    // „naprijed“ ponovo otvara kategoriju
    await page.goForward();
    await expect(page.getByTestId("product-name")).toHaveText(["Kafa"]);
    await expect(page.getByTestId("selected-category-name")).toBeFocused();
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
