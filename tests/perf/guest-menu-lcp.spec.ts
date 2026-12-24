/**
 * F089 — brzina menija gosta.
 *
 * AS-119: Meni se na simuliranoj mobilnoj 4G vezi učitava za manje od 3 sekunde (Largest Contentful Paint < 3 s).
 *
 * Mjeri se na Pixel 7 profilu, sa CDP ograničenjem mreže (Lighthouse "slow 4G": 1,6 Mbit/s, 150 ms RTT) i procesora (4x),
 * nad produkcijskim buildom. Test sam pravi svoj lokal (test-perf-f089 <sufiks>) sa realnim menijem i briše ga na kraju.
 * LCP se čita iz PerformanceObserver-a (bez fiksnih pauza: čeka se na stvarni LCP unos poslije učitavanja).
 */
import { expect, test, type Page } from "@playwright/test";
import { adminClient, Fixture, tableToken } from "../helpers/guest-e2e";
import { uniqueSuffix } from "../helpers/live-fixtures";

const LCP_BUDGET_MS = 3000;
const GALLERY = ["burgeri", "caj", "deserti", "dorucak", "glavna-jela", "kafa", "kokteli", "pice", "pivo", "rostilj", "salate", "sendvici"];

async function seedMenu(fx: Fixture, venueId: string): Promise<void> {
  const cats = GALLERY.map((k, i) => ({ venue_id: venueId, name: `Kategorija ${i + 1} ${k}`, position: i + 1, image_url: `/galerija/${k}.webp` }));
  const c = await fx.admin.from("categories").insert(cats).select("id");
  expect(c.error).toBeNull();
  const products = c.data!.flatMap((cat, ci) =>
    Array.from({ length: 8 }, (_, p) => ({
      venue_id: venueId,
      category_id: cat.id as string,
      name: `Proizvod ${ci + 1}-${p + 1}`,
      description: "Opis proizvoda za provjeru brzine učitavanja menija.",
      price: 1.5 + p,
      position: p,
    })),
  );
  const r = await fx.admin.from("products").insert(products);
  expect(r.error).toBeNull();
}

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  return cdp;
}

async function measureLcp(page: Page, url: string): Promise<number> {
  await page.addInitScript(() => {
    (window as unknown as { __lcp: number }).__lcp = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) (window as unknown as { __lcp: number }).__lcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto(url, { waitUntil: "load" });
  await expect(page.getByTestId("guest-menu")).toBeVisible();
  await page.getByTestId("guest-category").last().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.evaluate(() => window.scrollTo(0, 0));
  // LCP unos postoji tek poslije prvog prikaza; čekamo ga bez fiksne pauze
  await expect.poll(() => page.evaluate(() => (window as unknown as { __lcp: number }).__lcp), { timeout: 15_000 }).toBeGreaterThan(0);
  return page.evaluate(() => (window as unknown as { __lcp: number }).__lcp);
}

test.describe("F089 guest menu performance", () => {
  test("test_AS_119_menu_lcp_under_3s_on_simulated_mobile_4g", async ({ page }) => {
    test.setTimeout(180_000);
    const fx = new Fixture(adminClient(), uniqueSuffix());
    try {
      const venueId = await fx.venue("perf-f089");
      await seedMenu(fx, venueId);
      const token = await tableToken(fx.admin, venueId);
      await throttle(page);
      // prvi (hladni) pristup i tri topla; ocjenjuje se najgori
      const samples: number[] = [];
      for (let i = 0; i < 4; i++) {
        await page.goto("about:blank");
        samples.push(await measureLcp(page, `/m/${token}`));
      }
      // slike kategorija stvarno stižu kroz optimizator (nije slomljena slika)
      await expect.poll(() => page.getByTestId("category-image").first().evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      console.log(`AS-119 LCP uzorci (ms): ${samples.map((s) => Math.round(s)).join(", ")}`);
      expect(Math.max(...samples), `LCP uzorci ${samples.join(", ")} ms`).toBeLessThan(LCP_BUDGET_MS);
    } finally {
      await fx.cleanup();
    }
  });

  test("test_AS_119_failure_unknown_token_fails_fast_without_menu", async ({ page }) => {
    // grana greške: nepostojeći QR token ne smije pokazati meni i mora odgovoriti unutar budžeta
    await throttle(page);
    const t0 = Date.now();
    await page.goto("/m/nepostojeci-token-f089", { waitUntil: "load" });
    await expect(page.getByTestId("guest-not-found")).toBeVisible();
    await expect(page.getByTestId("guest-menu")).toHaveCount(0);
    expect(Date.now() - t0).toBeLessThan(LCP_BUDGET_MS * 2);
  });

  test("test_AS_119_side_effect_measurement_does_not_modify_other_venues", async ({ page }) => {
    test.setTimeout(120_000);
    const fx = new Fixture(adminClient(), uniqueSuffix());
    const count = async (t: string) => (await fx.admin.from(t).select("id", { count: "exact", head: true })).count;
    try {
      const other = await fx.venue("other");
      await seedMenu(fx, other);
      const before = [await count("orders"), await count("service_requests")];
      const mine = await fx.venue("mine");
      await seedMenu(fx, mine);
      const token = await tableToken(fx.admin, mine);
      await throttle(page);
      await measureLcp(page, `/m/${token}`);
      expect([await count("orders"), await count("service_requests")]).toEqual(before);
      const prods = await fx.admin.from("products").select("id", { count: "exact", head: true }).eq("venue_id", other);
      expect(prods.count).toBe(GALLERY.length * 8);
    } finally {
      await fx.cleanup();
    }
  });
});
