/**
 * F154: stranica gosta /m/<token> se otvara prije, tokom i poslije promjene koju radi
 * vlasnik ili superadmin kroz pravi UI (ne direktno u bazi).
 *
 * AS-048, AS-066, AS-075, AS-093, AS-099, AS-101, AS-116, AS-117.
 * Podaci za pripremu se upisuju service ključem; sama promjena uvijek ide kroz UI.
 */
import { expect, test } from "@playwright/test";
import { Fixture, adminClient, guestCategoryNames, login, openGuest, suffix, tableToken } from "../helpers/guest-e2e";
import { openCategory, openWaiter } from "../helpers/open-category";

const NEEDS_DB = "Nema SUPABASE_SECRET_KEY";
const skipNoDb = () => !process.env.SUPABASE_SECRET_KEY && !process.env.CI;

test.describe("F154 gost poslije promjena vlasnika i superadmina", () => {
  test("test_AS_048_guest_menu_before_during_after_superadmin_reenable", async ({ page, browser }, info) => {
    test.setTimeout(300_000);
    test.skip(skipNoDb(), NEEDS_DB);
    const fx = new Fixture(adminClient(), suffix(info));
    const supCtx = await browser.newContext();
    try {
      const name = `test-e2e-f154 Lokal ${fx.sfx}`;
      const vid = await fx.venue("Lokal");
      const cat = (await fx.admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
      await fx.admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Sok", price: 2.5 });
      const token = await tableToken(fx.admin, vid, 1);
      const supEmail = await fx.user("sup", "superadmin", null);

      // prije
      await openGuest(page, token);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("table-name")).toContainText("Sto 1");
      await openCategory(page);
      await expect(page.getByTestId("guest-product")).toHaveCount(1);

      // superadmin isključuje kroz UI
      const sp = await supCtx.newPage();
      await login(sp, supEmail);
      await expect(sp).toHaveURL(/\/admin$/, { timeout: 30_000 });
      const card = sp.getByTestId("venue-card").filter({ hasText: name });
      await card.getByRole("button", { name: "Isključi" }).click();
      await sp.getByRole("button", { name: "Da, isključi" }).click();
      await expect(card.getByTestId("venue-status")).toHaveText("Isključen", { timeout: 30_000 });

      // tokom: isti štampani QR pokazuje poruku, ne meni
      await openGuest(page, token);
      await expect(page.getByTestId("guest-disabled")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("guest-menu")).toHaveCount(0);

      // superadmin ponovo uključuje kroz UI
      await card.getByRole("button", { name: "Uključi" }).click();
      await expect(card.getByTestId("venue-status")).toHaveText("Proba", { timeout: 30_000 });

      // poslije: isti token, isti meni i sto
      await openGuest(page, token);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("guest-disabled")).toHaveCount(0);
      await expect(page.getByTestId("venue-name")).toContainText(name);
      await expect(page.getByTestId("table-name")).toContainText("Sto 1");
      await openCategory(page);
      await expect(page.getByTestId("product-name")).toContainText("Sok");
    } finally {
      await supCtx.close();
      await fx.cleanup();
    }
  });

  test("test_AS_093_guest_qr_before_during_after_owner_reactivation_same_token", async ({ page }, info) => {
    test.setTimeout(300_000);
    test.skip(skipNoDb(), NEEDS_DB);
    const fx = new Fixture(adminClient(), suffix(info));
    try {
      const vid = await fx.venue("Lokal");
      const cat = (await fx.admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
      await fx.admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Sok", price: 2.5 });
      const token1 = await tableToken(fx.admin, vid, 1);
      const token2 = await tableToken(fx.admin, vid, 2);
      const email = await fx.user("own", "owner", vid);
      const guest = await page.context().browser()!.newContext();
      const gp = await guest.newPage();
      try {
        await openGuest(gp, token1);
        await expect(gp.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });

        await login(page, email);
        await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
        await page.goto("/panel/stolovi");
        await expect(page.getByTestId("table-row")).toHaveCount(2, { timeout: 30_000 });
        const row1 = page.getByTestId("table-row").filter({ hasText: "Sto 1" });

        await page.getByRole("button", { name: "Deaktiviraj QR kod za Sto 1" }).click();
        await expect(row1.getByTestId("table-active-status")).toHaveText("Neaktivan", { timeout: 30_000 });

        // tokom: štampani kod stola 1 ne radi, kod stola 2 radi
        await openGuest(gp, token1);
        await expect(gp.getByTestId("guest-inactive")).toBeVisible({ timeout: 30_000 });
        await expect(gp.getByTestId("guest-menu")).toHaveCount(0);
        await openGuest(gp, token2);
        await expect(gp.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });

        await page.getByRole("button", { name: "Aktiviraj QR kod za Sto 1" }).click();
        await expect(row1.getByTestId("table-active-status")).toHaveText("Aktivan", { timeout: 30_000 });

        // poslije: isti štampani token ponovo radi
        await openGuest(gp, token1);
        await expect(gp.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
        await expect(gp.getByTestId("guest-inactive")).toHaveCount(0);
        await expect(gp.getByTestId("table-name")).toContainText("Sto 1");
        const t = await fx.admin.from("tables").select("token").eq("venue_id", vid).eq("number", 1).single();
        expect(t.data!.token).toBe(token1);
      } finally {
        await guest.close();
      }
    } finally {
      await fx.cleanup();
    }
  });

  test("test_AS_075_AS_101_guest_sees_product_before_hidden_and_after_owner_unhide", async ({ page }, info) => {
    test.setTimeout(300_000);
    test.skip(skipNoDb(), NEEDS_DB);
    const fx = new Fixture(adminClient(), suffix(info));
    try {
      const vid = await fx.venue("Lokal");
      const pica = (await fx.admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
      const hrana = (await fx.admin.from("categories").insert({ venue_id: vid, name: "Hrana", position: 2 }).select("id").single()).data!.id as string;
      await fx.admin.from("products").insert([
        { venue_id: vid, category_id: pica, name: "Kafa", price: 2, position: 1 },
        { venue_id: vid, category_id: pica, name: "Sok", price: 3, position: 2 },
        { venue_id: vid, category_id: hrana, name: "Pita", price: 4, position: 1 },
      ]);
      const token = await tableToken(fx.admin, vid, 1);
      const email = await fx.user("own", "owner", vid);
      const guest = await page.context().browser()!.newContext();
      const gp = await guest.newPage();
      try {
        // prije
        await openGuest(gp, token);
        expect(await guestCategoryNames(gp)).toEqual(["Pića", "Hrana"]);
        await openCategory(gp, "Pića");
        await expect(gp.getByTestId("product-name")).toHaveText(["Kafa", "Sok"]);

        await login(page, email);
        await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
        await page.goto("/panel/proizvodi");
        const kafa = page.getByTestId("product-row").filter({ hasText: "Kafa" });
        const pita = page.getByTestId("product-row").filter({ hasText: "Pita" });
        await expect(kafa).toBeVisible({ timeout: 30_000 });

        // vlasnik sakriva Kafu i jedini proizvod kategorije Hrana
        await page.getByRole("button", { name: "Sakrij proizvod Kafa" }).click();
        await expect(kafa.getByTestId("product-hidden-badge")).toBeVisible({ timeout: 30_000 });
        await page.getByRole("button", { name: "Sakrij proizvod Pita" }).click();
        await expect(pita.getByTestId("product-hidden-badge")).toBeVisible({ timeout: 30_000 });

        // tokom: Kafa se ne vidi, kategorija Hrana (svi proizvodi sakriveni) se ne vidi
        await openGuest(gp, token);
        expect(await guestCategoryNames(gp)).toEqual(["Pića"]);
        await openCategory(gp, "Pića");
        await expect(gp.getByTestId("product-name")).toHaveText(["Sok"]);
        await expect(gp.getByText("Kafa")).toHaveCount(0);

        // vlasnik vraća oba proizvoda
        await page.getByRole("button", { name: "Prikaži proizvod Kafa" }).click();
        await expect(kafa.getByTestId("product-hidden-badge")).toHaveCount(0, { timeout: 30_000 });
        await page.getByRole("button", { name: "Prikaži proizvod Pita" }).click();
        await expect(pita.getByTestId("product-hidden-badge")).toHaveCount(0, { timeout: 30_000 });

        // poslije: oba se ponovo prikazuju gostu
        await openGuest(gp, token);
        expect(await guestCategoryNames(gp)).toEqual(["Pića", "Hrana"]);
        await openCategory(gp, "Pića");
        await expect(gp.getByTestId("product-name")).toHaveText(["Kafa", "Sok"]);
        await gp.getByTestId("category-back").click();
        await openCategory(gp, "Hrana");
        await expect(gp.getByTestId("product-name")).toHaveText(["Pita"]);
      } finally {
        await guest.close();
      }
    } finally {
      await fx.cleanup();
    }
  });

  test("test_AS_066_guest_sees_new_category_order_after_owner_reorder_in_ui", async ({ page }, info) => {
    test.setTimeout(300_000);
    test.skip(skipNoDb(), NEEDS_DB);
    const fx = new Fixture(adminClient(), suffix(info));
    try {
      const vid = await fx.venue("Lokal");
      for (const [i, n] of ["Prva", "Druga", "Treća"].entries()) {
        const c = (await fx.admin.from("categories").insert({ venue_id: vid, name: n, position: i + 1 }).select("id").single()).data!.id as string;
        await fx.admin.from("products").insert({ venue_id: vid, category_id: c, name: `Proizvod ${n}`, price: 1 });
      }
      const token = await tableToken(fx.admin, vid, 1);
      const email = await fx.user("own", "owner", vid);
      const guest = await page.context().browser()!.newContext();
      const gp = await guest.newPage();
      try {
        await openGuest(gp, token);
        expect(await guestCategoryNames(gp)).toEqual(["Prva", "Druga", "Treća"]);

        await login(page, email);
        await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
        await page.goto("/panel/kategorije");
        const names = () => page.getByTestId("category-name").allTextContents();
        await expect.poll(names, { timeout: 30_000 }).toEqual(["Prva", "Druga", "Treća"]);
        await page.getByRole("button", { name: "Pomjeri kategoriju Treća gore" }).click();
        await expect.poll(names, { timeout: 30_000 }).toEqual(["Prva", "Treća", "Druga"]);
        await page.getByRole("button", { name: "Pomjeri kategoriju Prva dolje" }).click();
        await expect.poll(names, { timeout: 30_000 }).toEqual(["Treća", "Prva", "Druga"]);

        // poslije: gost vidi novi redosljed
        await openGuest(gp, token);
        expect(await guestCategoryNames(gp)).toEqual(["Treća", "Prva", "Druga"]);

        // vlasnik vraća redosljed, gost opet vidi prvobitni
        await page.getByRole("button", { name: "Pomjeri kategoriju Treća dolje" }).click();
        await expect.poll(names, { timeout: 30_000 }).toEqual(["Prva", "Treća", "Druga"]);
        await page.getByRole("button", { name: "Pomjeri kategoriju Druga gore" }).click();
        await expect.poll(names, { timeout: 30_000 }).toEqual(["Prva", "Druga", "Treća"]);
        await openGuest(gp, token);
        expect(await guestCategoryNames(gp)).toEqual(["Prva", "Druga", "Treća"]);
      } finally {
        await guest.close();
      }
    } finally {
      await fx.cleanup();
    }
  });

  test("test_AS_099_AS_101_category_image_loads_and_all_hidden_category_is_absent", async ({ page }, info) => {
    test.setTimeout(240_000);
    test.skip(skipNoDb(), NEEDS_DB);
    const fx = new Fixture(adminClient(), suffix(info));
    try {
      const vid = await fx.venue("Lokal");
      const mk = async (name: string, position: number, image_url: string | null) =>
        (await fx.admin.from("categories").insert({ venue_id: vid, name, position, image_url }).select("id").single()).data!.id as string;
      const kafa = await mk("Kafa", 1, "/galerija/kafa.webp");
      const sokovi = await mk("Sokovi", 2, "/galerija/sokovi.webp");
      const skrivena = await mk("Skrivena", 3, "/galerija/pice.webp");
      await mk("Prazna", 4, "/galerija/pivo.webp");
      const ins = await fx.admin.from("products").insert([
        { venue_id: vid, category_id: kafa, name: "Espresso", price: 1.5, is_hidden: false },
        { venue_id: vid, category_id: sokovi, name: "Sok", price: 2, is_hidden: false },
        { venue_id: vid, category_id: skrivena, name: "Skriven", price: 2, is_hidden: true },
        { venue_id: vid, category_id: skrivena, name: "Skriven dva", price: 2, is_hidden: true },
      ]);
      expect(ins.error).toBeNull();
      const token = await tableToken(fx.admin, vid, 1);
      await openGuest(page, token);
      expect(await guestCategoryNames(page)).toEqual(["Kafa", "Sokovi"]);

      // AS-099: kartice sa slikom, slika se stvarno učitala (širina veća od nule)
      const cards = page.getByTestId("guest-category");
      await expect(cards).toHaveCount(2);
      const images = page.getByTestId("category-image");
      await expect(images).toHaveCount(2);
      for (let i = 0; i < 2; i++) {
        await expect(cards.nth(i).getByTestId("category-image")).toBeVisible();
        await expect
          .poll(() => images.nth(i).evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0), { timeout: 30_000 })
          .toBe(true);
      }
      await expect(page.getByTestId("category-image-placeholder")).toHaveCount(0);

      // AS-101: kategorija sa svim sakrivenim proizvodima i prazna kategorija se ne vide
      await expect(page.getByText("Skrivena", { exact: true })).toHaveCount(0);
      await expect(page.getByText("Prazna", { exact: true })).toHaveCount(0);
      await expect(page.getByText("Skriven", { exact: false })).toHaveCount(0);
    } finally {
      await fx.cleanup();
    }
  });

  test("test_AS_116_AS_117_english_cookie_keeps_cart_orders_and_error_pages_serbian_without_language_control", async ({ page }, info) => {
    test.setTimeout(300_000);
    test.skip(skipNoDb(), NEEDS_DB);
    const fx = new Fixture(adminClient(), suffix(info));
    const ENGLISH = /\b(Cart|Basket|Checkout|Place order|Send order|My orders|Table:|Back to|Total|Call (the )?waiter|Add to|Close|Retry|Not found|Unavailable|Order sent|Thank you)\b/;
    const LANG_CONTROL = /srpski|serbian|english|engleski|jezik|language|locale|^(en|sr|eng|srp)$/i;
    const noLanguageControl = async () => {
      expect(await page.locator("select, [role=combobox], [role=listbox], [role=radiogroup], [role=menu], [role=menuitem], [role=tab], [role=switch], a[hreflang], [lang]:not(html)").count()).toBe(0);
      const hits = await page.evaluate((src) => {
        const re = new RegExp(src, "i");
        const found: string[] = [];
        for (const el of Array.from(document.querySelectorAll("body *:not(script):not(style):not(noscript):not(template)"))) {
          const own = Array.from(el.childNodes).filter((n) => n.nodeType === 3).map((n) => n.textContent?.trim() ?? "").join(" ").trim();
          const attrs = ["aria-label", "title", "value", "name", "alt", "href", "data-testid", "id"].map((a) => el.getAttribute(a) ?? "");
          for (const v of [own, ...attrs]) if (v && re.test(v)) found.push(`${el.tagName}:${v}`);
        }
        return found;
      }, LANG_CONTROL.source);
      expect(hits).toEqual([]);
    };
    const serbianOnly = async () => {
      const text = await page.locator("body").innerText();
      expect(text).not.toMatch(ENGLISH);
    };
    try {
      const vid = await fx.venue("Lokal");
      const cat = (await fx.admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
      await fx.admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Sok", price: 2.5 });
      const token = await tableToken(fx.admin, vid, 1);
      const offTable = (await fx.admin.from("tables").insert({ venue_id: vid, number: 2, name: "Sto 2", is_active: false }).select("token").single()).data!.token as string;
      const offVenue = await fx.venue("Isključen", "disabled");
      const offVenueToken = await tableToken(fx.admin, offVenue, 1);

      await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", domain: "localhost", path: "/" }]);

      // stranice greške
      for (const [tok, id, title] of [
        ["token-koji-ne-postoji-f154", "guest-not-found", "QR kod nije pronađen"],
        [offTable, "guest-inactive", "QR kod nije aktivan"],
        [offVenueToken, "guest-disabled", "Poručivanje trenutno nije dostupno"],
      ] as const) {
        await openGuest(page, tok);
        await expect(page.getByTestId(id)).toBeVisible({ timeout: 30_000 });
        await expect(page.getByRole("heading")).toHaveText(title);
        await serbianOnly();
        await noLanguageControl();
      }

      // meni
      await openGuest(page, token);
      await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
      await expect(page.getByTestId("table-name")).toContainText("Sto 1");
      await expect(page.getByTestId("cart-button")).toContainText("Korpa");
      await openWaiter(page);
      await expect(page.getByRole("button", { name: "Pozovi konobara" })).toBeVisible();
      await serbianOnly();
      await page.getByTestId("tab-menu").click();
      await serbianOnly();
      await noLanguageControl();

      // korpa: prazna, pa sa proizvodom, pa poslata porudžbina
      await page.getByTestId("cart-button").click();
      await expect(page.getByTestId("cart-empty")).toContainText("Korpa je prazna");
      await serbianOnly();
      await noLanguageControl();
      await page.getByTestId("cart-close").click();
      await openCategory(page);
      await expect(page.getByTestId("product-add")).toContainText("Dodaj");
      await page.getByTestId("product-add").click();
      await expect(page.getByTestId("cart-count")).toHaveText("1");
      await page.getByTestId("cart-button").click();
      await expect(page.getByTestId("order-submit")).toHaveText("Pošalji porudžbinu");
      await expect(page.getByTestId("cart-total")).toContainText("Ukupno");
      await serbianOnly();
      await noLanguageControl();
      await page.getByTestId("order-submit").click();
      await expect(page.getByTestId("order-confirmation")).toContainText("Porudžbina je poslata", { timeout: 30_000 });
      await serbianOnly();
      await noLanguageControl();
      await page.getByTestId("order-done").click();

      // moje porudžbine
      await page.getByTestId("my-orders-button").click();
      await expect(page.getByTestId("my-order")).toHaveCount(1, { timeout: 30_000 });
      await expect(page.getByTestId("my-order-status")).toHaveText("Čeka potvrdu");
      await expect(page.getByTestId("my-orders-panel")).toContainText("Moje porudžbine");
      await serbianOnly();
      await noLanguageControl();
    } finally {
      await fx.cleanup();
    }
  });
});
