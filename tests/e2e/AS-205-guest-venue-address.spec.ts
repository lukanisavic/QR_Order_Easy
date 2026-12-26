import { readFile, mkdir } from "node:fs/promises";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { expect, test, type Page } from "@playwright/test";
import { adminClient, Fixture, login, suffix } from "../helpers/guest-e2e";
import { openCategory, openWaiter } from "../helpers/open-category";

/**
 * F215 (AS-205): vlasnikov QR vodi na /<naziv-lokala>/<kod>, a štampani /m/<kod> otvara isti sto sa istom korpom,
 * porudžbinama i pauzom za pozive. Samo sopstveni test lokal; kodovi se nigdje ne ispisuju.
 */
test("test_AS_205_AS_085_AS_087_AS_089_AS_092_AS_093_AS_094_guest_venue_address", async ({ page, browser }, info) => {
  test.setTimeout(300_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  try {
    const venueId = await fx.venue("x");
    expect((await admin.from("venues").update({ name: `test-e2e-f215 Kafić Šank Đurđevak ${fx.sfx}` }).eq("id", venueId)).error).toBeNull();
    const slug = `test-e2e-f215-kafic-sank-djurdjevak-${fx.sfx}`.slice(0, 40).replace(/-+$/, "");
    const cat = (await admin.from("categories").insert({ venue_id: venueId, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    expect((await admin.from("products").insert({ venue_id: venueId, category_id: cat, name: "Espresso", price: 1.5 })).error).toBeNull();
    const table = (await admin.from("tables").insert({ venue_id: venueId, number: 1, name: "Sto 1" }).select("id,token").single()).data!;
    const owner = await fx.user("own", "owner", venueId);

    // vlasnik: adresa na ekranu i u preuzetom PNG-u
    const ownerContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const op = await ownerContext.newPage();
    await login(op, owner);
    await expect(op).toHaveURL(/\/panel$/, { timeout: 30_000 });
    await op.goto("/panel/stolovi");
    const link = op.getByTestId("table-qr-url");
    await expect(link).toBeVisible({ timeout: 30_000 });
    const shown = new URL((await link.textContent())!);
    expect(shown.pathname).toBe(`/${slug}/${table.token}`);
    const downloading = op.waitForEvent("download");
    await op.getByTestId("table-qr-download").click();
    const png = PNG.sync.read(await readFile(await (await downloading).path()));
    const decoded = new URL(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)!.data);
    expect(decoded.href).toBe(shown.href);
    if (info.project.name === "desktop-chromium") {
      await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
      for (const width of [375, 768, 1280]) {
        await op.setViewportSize({ width, height: 800 });
        await expect(link).toBeVisible();
        expect(await op.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await op.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F215-stolovi-${width}.png`, fullPage: true });
      }
    }
    await ownerContext.close();

    const printed = `/m/${table.token}`;
    const fresh = decoded.pathname;
    const menu = async (p: Page, path: string) => {
      const res = await p.goto(path);
      expect(res!.status()).toBe(200);
      await expect(p.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
      expect(new URL(p.url()).pathname).toBe(path); // bez preusmjerenja
    };

    // korpa: dodato na štampanoj adresi vidi se na novoj; i pogrešan naziv otvara isti sto
    await page.context().addCookies([{ name: "NEXT_LOCALE", value: "en", url: new URL("/", info.project.use.baseURL!).href }]);
    await menu(page, printed);
    await openCategory(page);
    await page.locator('[data-testid="guest-product"]', { hasText: "Espresso" }).getByTestId("product-add").click();
    await expect(page.getByTestId("cart-count")).toHaveText("1");
    await menu(page, `/staro-ime-lokala/${table.token}`);
    await expect(page.getByTestId("cart-count")).toHaveText("1");
    await menu(page, fresh);
    await expect(page.locator("html")).toHaveAttribute("lang", "sr-Latn");
    await expect(page.getByTestId("guest-menu")).toContainText("Kafić Šank Đurđevak");
    await expect(page.getByTestId("guest-menu")).toContainText("Sto 1");
    await expect(page.getByTestId("cart-count")).toHaveText("1");

    // porudžbina i poziv poslani sa nove adrese
    await page.getByTestId("cart-button").click();
    await page.getByTestId("order-submit").click();
    await expect(page.getByTestId("order-confirmation")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("order-done").click();
    await openWaiter(page);
    await page.getByTestId("call-waiter").click();
    // „pozvan“ se pojavi tek kad server odgovori (dugme je onemogućeno i dok se šalje)
    await expect(page.getByTestId("call-waiter")).toContainText("Konobar je pozvan", { timeout: 30_000 });
    const orders = (await admin.from("orders").select("table_id").eq("venue_id", venueId)).data!;
    expect(orders).toEqual([{ table_id: table.id }]);

    // ista porudžbina i ista pauza na štampanoj adresi
    await menu(page, printed);
    await openWaiter(page);
    await expect(page.getByTestId("call-waiter")).toBeDisabled();
    await page.getByTestId("my-orders-button").click();
    await expect(page.getByTestId("my-order-number")).toHaveText("#1", { timeout: 30_000 });

    // AS-092 / AS-093: isključen kod pa ponovo uključen, na obje adrese
    expect((await admin.from("tables").update({ is_active: false }).eq("id", table.id)).error).toBeNull();
    for (const path of [fresh, printed]) {
      await page.goto(path);
      await expect(page.getByTestId("guest-inactive")).toBeVisible({ timeout: 30_000 });
    }
    expect((await admin.from("tables").update({ is_active: true }).eq("id", table.id)).error).toBeNull();
    for (const path of [fresh, printed]) await menu(page, path);

    // AS-094: nepostojeći kod isto se ponaša na obje adrese; nepostojeća stranica je i dalje 404
    const unknown = "nePostojeciKod00000000";
    for (const path of [`/m/${unknown}`, `/${slug}/${unknown}`]) {
      const res = await page.goto(path);
      expect(res!.status()).toBe(200);
      await expect(page.getByTestId("guest-not-found")).toBeVisible({ timeout: 30_000 });
    }
    for (const path of ["/nepostojeca/stranica", `/${slug}/kratko`]) expect((await page.goto(path))!.status(), path).toBe(404);
  } finally {
    await fx.cleanup();
  }
});
