/**
 * F089 — brzina menija gosta.
 *
 * AS-119: Meni se na simuliranoj mobilnoj 4G vezi učitava za manje od 3 sekunde (Largest Contentful Paint < 3 s).
 *
 * Mjeri se na Pixel 7 profilu, sa CDP ograničenjem mreže i procesora po Lighthouse DevTools profilu
 * (tests/helpers/perf-profile.ts), nad produkcijskim buildom koji config sam napravi. Test pravi svoj lokal sa realnim
 * menijem; kartice iznad pregiba imaju slike iz Supabase Storage-a (pa je i LCP element otpremljena slika). Na kraju briše
 * i redove i slike. Keš optimizatora slika se briše prije hladnog uzorka (F198).
 * LCP se čita iz PerformanceObserver-a (bez fiksnih pauza: čeka se na stvarni LCP unos poslije učitavanja).
 */
import { expect, test, type Page } from "@playwright/test";
import { adminClient, Fixture, tableToken } from "../helpers/guest-e2e";
import { uniqueSuffix } from "../helpers/live-fixtures";
import { cdpNetworkConditions, clearImageCache, LCP_BUDGET_MS, SLOW_4G } from "../helpers/perf-profile";

const BUCKET = "venue-images";
/** Koliko prvih kategorija dobija sliku iz Storage-a: sve kartice koje stanu na ekran Pixel 7. */
const STORAGE_CARDS = 4;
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

/**
 * Prve kategorije (kartice iznad pregiba) dobijaju slike iz Storage-a, kao da ih je vlasnik otpremio: WebP, najduža
 * strana 1600 px, kvalitet 0,85 (isto kao src/lib/menu/image-compress.ts). Prva je uspravna (kao slika s
 * telefona, najteži prenos), druga položena (mješoviti formati, kao u demo lokalu). Putanje dodaje u `uploaded` odmah po
 * otpremanju, da se obrišu i kad nešto kasnije padne.
 */
async function seedStorageImages(fx: Fixture, page: Page, venueId: string, uploaded: string[]): Promise<void> {
  const cats = await fx.admin.from("categories").select("id").eq("venue_id", venueId).order("position").limit(STORAGE_CARDS);
  expect(cats.error).toBeNull();
  await page.goto("/galerija/rostilj.webp");
  const encoded = await page.evaluate(async () => {
    const bitmap = await createImageBitmap(await (await fetch("/galerija/rostilj.webp")).blob());
    const encode = (width: number, height: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      // isječak srazmjeran cilju (object-cover), bez razvlačenja
      const k = Math.max(width / bitmap.width, height / bitmap.height);
      canvas.getContext("2d")!.drawImage(bitmap, (width - bitmap.width * k) / 2, (height - bitmap.height * k) / 2, bitmap.width * k, bitmap.height * k);
      return canvas.toDataURL("image/webp", 0.85).split(",")[1];
    };
    return { landscape: encode(1600, 1067), portrait: encode(1067, 1600) };
  });
  for (const [i, cat] of cats.data!.entries()) {
    const body = Buffer.from(i === 1 ? encoded.landscape : encoded.portrait, "base64");
    const objectPath = `${venueId}/categories/${cat.id}-${crypto.randomUUID()}.webp`;
    const up = await fx.admin.storage.from(BUCKET).upload(objectPath, body, { contentType: "image/webp" });
    expect(up.error).toBeNull();
    uploaded.push(objectPath);
    const upd = await fx.admin.from("categories").update({ image_url: objectPath }).eq("id", cat.id);
    expect(upd.error).toBeNull();
  }
  console.log(`AS-119 Storage slike: ${uploaded.length} (uspravna ${Buffer.from(encoded.portrait, "base64").length} B, druga položena ${Buffer.from(encoded.landscape, "base64").length} B)`);
}

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", cdpNetworkConditions());
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: SLOW_4G.cpuSlowdown });
  return cdp;
}

type LcpSample = { lcp: number; element: string; ttfb: number; image: string };

async function measureLcp(page: Page, url: string): Promise<LcpSample> {
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: number; __lcpElement: string };
    w.__lcp = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & { url?: string; element?: Element })[]) {
        w.__lcp = e.startTime;
        w.__lcpElement = e.url || e.element?.tagName || "?";
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto(url, { waitUntil: "load" });
  await expect(page.getByTestId("guest-menu")).toBeVisible();
  // Odložene slike ostalih kartica (tražene poslije load-a) moraju stići: i kasniji LCP unos se računa
  await expect(page.getByTestId("category-image-pending")).toHaveCount(0, { timeout: 30_000 });
  // Sve slike iznad pregiba moraju biti nacrtane prije čitanja, inače bi se pročitao raniji (tekstualni) LCP unos
  await page.waitForFunction(() => [...document.images].filter((i) => i.getBoundingClientRect().top < innerHeight).every((i) => i.complete && i.naturalWidth > 0));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await expect.poll(() => page.evaluate(() => (window as unknown as { __lcp: number }).__lcp), { timeout: 15_000 }).toBeGreaterThan(0);
  return page.evaluate(() => {
    const w = window as unknown as { __lcp: number; __lcpElement: string };
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    // gdje je vrijeme otišlo (LCP slika: zahtjev, prvi bajt, kraj, bajtovi), da se pad testa može objasniti
    const r = performance.getEntriesByName(w.__lcpElement)[0] as PerformanceResourceTiming | undefined;
    const image = r ? `start ${Math.round(r.startTime)}, prvi bajt ${Math.round(r.responseStart)}, kraj ${Math.round(r.responseEnd)}, ${r.transferSize} B` : "?";
    return { lcp: w.__lcp, element: w.__lcpElement, ttfb: nav.responseStart - nav.requestStart, image };
  });
}

test.describe("F089 guest menu performance", () => {
  test("test_AS_119_menu_lcp_under_3s_on_simulated_mobile_4g", async ({ page }) => {
    test.setTimeout(180_000);
    const fx = new Fixture(adminClient(), uniqueSuffix());
    const uploaded: string[] = [];
    try {
      const venueId = await fx.venue("perf-f089");
      await seedMenu(fx, venueId);
      await seedStorageImages(fx, page, venueId, uploaded);
      const token = await tableToken(fx.admin, venueId);
      await clearImageCache();
      await throttle(page);
      // prvi (hladni) pristup i tri topla; ocjenjuje se najgori
      const samples: LcpSample[] = [];
      for (let i = 0; i < 4; i++) {
        await page.goto("about:blank");
        samples.push(await measureLcp(page, `/m/${token}`));
      }
      // slike iz Storage-a stvarno stižu kroz optimizator (nisu slomljene), a LCP element je jedna od njih
      const first = page.getByTestId("category-image").first();
      expect(decodeURIComponent((await first.getAttribute("src")) ?? "")).toContain(uploaded[0]);
      await expect.poll(() => first.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      // kartice su iste veličine: iz keša se u istom kadru zna prva prijaviti i druga, pa se ne traži baš prva (kasni LCP hvata budžet)
      for (const s of samples) expect(decodeURIComponent(s.element)).toContain(`${BUCKET}/${venueId}/categories/`);
      const times = samples.map((s) => Math.round(s.lcp));
      console.log(`AS-119 LCP uzorci (ms): ${times.join(", ")}`);
      console.log(`AS-119 LCP element (hladni): ${samples[0].element}; TTFB zahtjeva (ms): ${samples.map((s) => Math.round(s.ttfb)).join(", ")}`);
      console.log(`AS-119 LCP slika (hladni, ms): ${samples[0].image}`);
      // meni zauzima cijelu širinu telefona (širina ne smije zavisiti od izabrane slike)
      const width = await first.evaluate((el) => [el.getBoundingClientRect().width, window.innerWidth]);
      expect(width[0]).toBeGreaterThan(width[1] - 40);
      // dokaz da je usporenje mreže stvarno primijenjeno
      expect(samples[0].ttfb).toBeGreaterThanOrEqual(SLOW_4G.latencyMs);
      expect(Math.max(...times), `LCP uzorci ${times.join(", ")} ms`).toBeLessThan(LCP_BUDGET_MS);
    } finally {
      if (uploaded.length) expect((await fx.admin.storage.from(BUCKET).remove(uploaded)).error).toBeNull();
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
