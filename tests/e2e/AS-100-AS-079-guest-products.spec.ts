import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { openCategory } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

/**
 * F043: gost (anon, bez prijave) vidi proizvode kategorije sa nazivom, opisom i cijenom
 * u formatu „3,50 €“ (AS-100, AS-076); proizvod „trenutno nema“ je nedostupan i bez
 * dugmeta za dodavanje (AS-079); sakriven proizvod se ne vidi, nova cijena odmah važi
 * (AS-072/074/075).
 */
test("test_AS_100_AS_079_AS_076_guest_sees_products_unavailable_and_prices", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const venueIds: string[] = [];
  try {
    const mkV = async (n: string) => {
      const r = await admin.from("venues").insert({ name: n, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single();
      venueIds.push(r.data!.id as string);
      return r.data!.id as string;
    };
    const vid = await mkV(`test-e2e-f43 Lokal ${sfx}`);
    const otherId = await mkV(`test-e2e-f43 Drugi ${sfx}`);
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    const otherCat = (await admin.from("categories").insert({ venue_id: otherId, name: "Tuđa", position: 1 }).select("id").single()).data!.id as string;
    await admin.from("products").insert([
      { venue_id: vid, category_id: cat, name: "Espresso", description: "Jaka kafa", price: 1.5, is_hidden: false, is_unavailable: false },
      { venue_id: vid, category_id: cat, name: "Sok", description: "Cijeđen", price: 3.5, is_hidden: false, is_unavailable: true },
      { venue_id: vid, category_id: cat, name: "Skriveno", description: null, price: 9, is_hidden: true, is_unavailable: false },
    ]);
    await admin.from("products").insert({ venue_id: otherId, category_id: otherCat, name: "NeštoTuđe", price: 1 });
    const token = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single()).data!.token as string;

    await page.goto(`/m/${token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    // F149: početni prikaz su kartice kategorija; klik otvara samo proizvode te kategorije
    await expect(page.getByTestId("guest-product")).toHaveCount(0);
    await openCategory(page);
    await expect(page.getByTestId("guest-category")).toHaveCount(0);
    const sok = page.locator('[data-testid="guest-product"]', { hasText: "Sok" });
    await expect(sok).toContainText("Cijeđen");
    await expect(sok.getByTestId("product-price")).toHaveText(/^3,50\s€$/);
    await expect(sok.getByTestId("product-unavailable")).toBeVisible();
    await expect(sok.getByRole("button")).toHaveCount(0);
    const esp = page.locator('[data-testid="guest-product"]', { hasText: "Espresso" });
    await expect(esp).toContainText("Jaka kafa");
    await expect(page.getByText("Skriveno")).toHaveCount(0);
    await expect(page.getByText("NeštoTuđe")).toHaveCount(0);
    await page.goBack(); // dugme nazad u browseru vraća na kategorije
    await expect(page.getByTestId("guest-category")).toHaveCount(1);
    await openCategory(page);

    // promjena cijene odmah važi (bez keša)
    await admin.from("products").update({ price: 2.25 }).eq("venue_id", vid).eq("name", "Espresso");
    await page.reload();
    await openCategory(page);
    await expect(esp.getByTestId("product-price")).toHaveText(/^2,25\s€$/);
  } finally {
    expect.soft(await collectCleanup(async (step) => {
      for (const id of venueIds) {
        await step(admin.from("products").delete().eq("venue_id", id));
        await step(admin.from("tables").delete().eq("venue_id", id));
        await step(admin.from("categories").delete().eq("venue_id", id));
        await step(admin.from("venues").delete().eq("id", id));
      }
    }), "čišćenje test podataka").toEqual([]);
  }
});

/** F154: lokal sa dvije kategorije — klik na jednu prikazuje samo njene proizvode, proizvodi druge se ne vide (AS-100). */
test("test_AS_100_two_categories_click_shows_only_that_categorys_products", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let vid: string | undefined;
  try {
    vid = (await admin.from("venues").insert({ name: `test-e2e-f154 Dvije ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single()).data!.id as string;
    const pica = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    const hrana = (await admin.from("categories").insert({ venue_id: vid, name: "Hrana", position: 2 }).select("id").single()).data!.id as string;
    await admin.from("products").insert([
      { venue_id: vid, category_id: pica, name: "Kafa", price: 2, position: 1 },
      { venue_id: vid, category_id: pica, name: "Sok", price: 3, position: 2 },
      { venue_id: vid, category_id: hrana, name: "Pita", price: 4, position: 1 },
    ]);
    const token = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single()).data!.token as string;

    await page.goto(`/m/${token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("guest-category")).toHaveCount(2);
    await expect(page.getByTestId("guest-product")).toHaveCount(0);

    await openCategory(page, "Pića");
    await expect(page.getByTestId("product-name")).toHaveText(["Kafa", "Sok"]);
    await expect(page.getByText("Pita")).toHaveCount(0);

    await page.getByTestId("category-back").click();
    await expect(page.getByTestId("guest-category")).toHaveCount(2);
    await openCategory(page, "Hrana");
    await expect(page.getByTestId("product-name")).toHaveText(["Pita"]);
    await expect(page.getByText("Kafa")).toHaveCount(0);
    await expect(page.getByText("Sok")).toHaveCount(0);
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
