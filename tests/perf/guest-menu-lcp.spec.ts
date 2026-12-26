/**
 * F089 — brzina menija gosta.
 *
 * AS-119: Meni se na simuliranoj mobilnoj 4G vezi učitava za manje od 3 sekunde (Largest Contentful Paint < 3 s).
 *
 * Mjeri se na Pixel 7 profilu, sa CDP ograničenjem mreže i procesora po Lighthouse DevTools profilu
 * (tests/helpers/perf-profile.ts), nad produkcijskim buildom koji config sam napravi. Test pravi svoj lokal sa realnim
 * menijem; kartice iznad pregiba imaju slike iz Supabase Storage-a (pa je i LCP element otpremljena slika). Na kraju briše
 * i redove i slike. Keš optimizatora slika se briše prije hladnog uzorka (F198).
 * F209: otpremanje ovdje ide mimo aplikacije (admin klijent), pa test potom, kao pregledač vlasnika, izvrši isti kod
 * zagrijavanja (src/lib/guest/image-variants.ts) za iste otpremljene fajlove, i ni za šta drugo (ne za galeriju ni obrisan fajl).
 * "Hladni" uzorak je tako prvi gost poslije vlasnikovog otpremanja.
 * F228: i oštri ekrani (DPR 3) sa devet detaljnih otpremljenih slika, meni koji se otvara na Hrani, različiti dugi opisi
 * proizvoda i jedan nezagrijan uzorak (prvi gost kad zagrijavanje nije stiglo).
 * F230: i jedan uzorak sa sporim prvim upitom u bazu (samo nad lokalnim steakom, kroz tests/perf/db-delay-proxy.mjs).
 * LCP se čita iz PerformanceObserver-a (bez fiksnih pauza: čeka se na stvarni LCP unos poslije učitavanja).
 */
import { readFileSync } from "node:fs";
import { devices, expect, test, type Browser, type Page } from "@playwright/test";
import ts from "typescript";
import { guestImageUrls, type GuestImageKind } from "../../src/lib/guest/image-variants";
import { CATEGORY_IMAGE_MIN_ASPECT, IMAGE_MAX_BYTES, IMAGE_TYPES } from "../../src/lib/menu/category-image";
import { storedImageUrl } from "../../src/lib/storage/stored-image";
import { adminClient, Fixture, tableToken } from "../helpers/guest-e2e";
import { uniqueSuffix } from "../helpers/live-fixtures";
import { cdpNetworkConditions, clearImageCache, LCP_BUDGET_MS, SLOW_4G } from "../helpers/perf-profile";

const BUCKET = "venue-images";
type Compressed = { base64: string; type: string; width: number; height: number };
const bytes = (i: Compressed) => Buffer.from(i.base64, "base64").length;
/** Koliko prvih kategorija dobija sliku iz Storage-a: sve kartice koje stanu na ekran Pixel 7. */
const STORAGE_CARDS = 4;
const GALLERY = ["burgeri", "caj", "deserti", "dorucak", "glavna-jela", "kafa", "kokteli", "pice", "pivo", "rostilj", "salate", "sendvici"];

const WORDS = "svježe domaće tradicionalno sir paradajz piletina roštilj umak začini limun menta čokolada vanila orah med kajmak lepinja krompir salata masline bosiljak".split(" ");
/** Različit opis za svaki proizvod (do 120 znakova), da se HTML ne može neprirodno dobro stisnuti. */
const variedText = (i: number) => Array.from({ length: 14 }, (_, k) => WORDS[(i * 7 + k * k * 3 + i * k) % WORDS.length]).join(" ").slice(0, 120);

async function seedMenu(fx: Fixture, venueId: string, { varied = false, perCategory = 8, group = "pice" } = {}): Promise<void> {
  const cats = GALLERY.map((k, i) => ({ venue_id: venueId, name: `Kategorija ${i + 1} ${k}`, position: i + 1, image_url: `/galerija/${k}.webp`, menu_group: group }));
  const c = await fx.admin.from("categories").insert(cats).select("id");
  expect(c.error).toBeNull();
  const products = c.data!.flatMap((cat, ci) =>
    Array.from({ length: perCategory }, (_, p) => ({
      venue_id: venueId,
      category_id: cat.id as string,
      name: `Proizvod ${ci + 1}-${p + 1}`,
      description: varied ? variedText(ci * 31 + p) : "Opis proizvoda za provjeru brzine učitavanja menija.",
      price: 1.5 + p,
      position: p,
    })),
  );
  const r = await fx.admin.from("products").insert(products);
  expect(r.error).toBeNull();
}

const transpile = (file: string) =>
  ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;

const uploadKind = (objectPath: string): GuestImageKind => (objectPath.includes("/logo/") ? "logo" : "category");

/**
 * F209: zagrijavanje iz aplikacije, izvršeno u pregledniku kao poslije vlasnikovog otpremanja. Poseban kontekst, da mjerenje
 * ništa od ovoga nema u kešu preglednika. Vraća zagrijane adrese.
 */
async function warmAsOwnerUpload(browser: Browser, baseURL: string, uploaded: string[]): Promise<string[]> {
  const images = uploaded.map((p) => ({ kind: uploadKind(p), src: storedImageUrl(p)! }));
  const expected = images.flatMap((i) => guestImageUrls(i.kind, i.src));
  if (!expected.length) return [];
  const context = await browser.newContext({ baseURL, ignoreHTTPSErrors: true });
  try {
    const page = await context.newPage();
    await page.goto("/galerija/rostilj.webp");
    const seen: string[] = [];
    page.on("response", (r) => {
      if (r.url().includes("/_next/image")) seen.push(`${r.status()} ${r.headers()["content-type"]} ${r.headers()["x-vercel-cache"] ?? r.headers()["x-nextjs-cache"] ?? "?"}`);
    });
    const started = Date.now();
    await page.evaluate(
      async ({ code, images }) => {
        const mod = {} as { warmGuestImage: (kind: string, src: string) => Promise<void> };
        new Function("exports", code)(mod);
        // jedno po jedno, kao što vlasnik otprema (ne sve odjednom)
        // aplikacija ne čeka; test čeka, ali ne beskonačno (zahtjev koji visi ne smije pojesti vrijeme mjerenja)
        for (const i of images) await Promise.race([mod.warmGuestImage(i.kind, i.src), new Promise((r) => setTimeout(r, 30_000))]);
      },
      { code: transpile("src/lib/guest/image-variants.ts"), images },
    );
    console.log(`AS-119 zagrijavanje: ${expected.length} adresa za ${Date.now() - started} ms: ${seen.join("; ")}`);
    // bez uspješnog zagrijavanja mjerenje ne bi predstavljalo stvarno otpremanje
    // soft: i kad jedna obrada padne, uzorci se mjere i zapisuju
    expect.soft(seen).toHaveLength(expected.length);
    for (const s of seen) expect.soft(s).toMatch(/^200 image\/webp/);
    return expected;
  } finally {
    await context.close();
  }
}

/**
 * Stvarna funkcija kompresije iz aplikacije (src/lib/menu/image-compress.ts), prevedena u JavaScript i izvršena u pregledniku,
 * s istim opcijama kao pri otpremanju slike kategorije. Ulaz je bezgubitni PNG zadate veličine (kao fotografija s telefona).
 */
async function compressAsUpload(
  page: Page,
  sizes: [number, number][],
  options: { minAspect?: number } = { minAspect: CATEGORY_IMAGE_MIN_ASPECT },
  noise = 0,
): Promise<Compressed[]> {
  const code = transpile("src/lib/menu/image-compress.ts");
  await page.goto("/galerija/rostilj.webp");
  return page.evaluate(
    async ({ code, deps, options, sizes, noise }) => {
      const mod = {} as { compressImage: (f: File, o: { minAspect?: number }) => Promise<{ ok: boolean; blob?: Blob }> };
      new Function("exports", "require", code)(mod, () => deps);
      const bitmap = await createImageBitmap(await (await fetch("/galerija/rostilj.webp")).blob());
      const out = [];
      for (const [width, height] of sizes) {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        // isječak srazmjeran cilju (object-cover), bez razvlačenja
        const k = Math.max(width / bitmap.width, height / bitmap.height);
        canvas.getContext("2d")!.drawImage(bitmap, (width - bitmap.width * k) / 2, (height - bitmap.height * k) / 2, bitmap.width * k, bitmap.height * k);
        if (noise) {
          // zrno kao na fotografiji (deterministički), da slika nije neprirodno lako stisljiva
          const ctx = canvas.getContext("2d")!;
          const data = ctx.getImageData(0, 0, width, height);
          let seed = 1;
          for (let p = 0; p < data.data.length; p += 4) {
            seed = (seed * 48271) % 2147483647;
            const d = (seed % (2 * noise + 1)) - noise;
            for (let c = 0; c < 3; c++) data.data[p + c] += d;
          }
          ctx.putImageData(data, 0, 0);
        }
        const png = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), "image/png"));
        const r = await mod.compressImage(new File([png], "telefon.png", { type: "image/png" }), options);
        if (!r.ok || !r.blob) throw new Error("kompresija nije uspjela");
        const result = await createImageBitmap(r.blob);
        const url = await new Promise<string>((res) => {
          const reader = new FileReader();
          reader.onload = () => res(reader.result as string);
          reader.readAsDataURL(r.blob!);
        });
        out.push({ base64: url.split(",")[1], type: r.blob.type, width: result.width, height: result.height });
      }
      return out;
    },
    { code, deps: { IMAGE_MAX_BYTES, IMAGE_TYPES }, options, sizes, noise },
  );
}

async function upload(fx: Fixture, objectPath: string, image: Compressed, uploaded: string[]): Promise<void> {
  const up = await fx.admin.storage.from(BUCKET).upload(objectPath, Buffer.from(image.base64, "base64"), { contentType: image.type });
  expect(up.error).toBeNull();
  uploaded.push(objectPath);
}

/**
 * Kategorije od `from` (kartice iznad pregiba) dobijaju slike iz Storage-a, kao da ih je vlasnik otpremio (stvarna kompresija i
 * isijecanje). Prva od njih je uspravna (kao slika s telefona, najteži slučaj), druga položena (mješoviti formati, kao u demo
 * lokalu). Putanje dodaje u `uploaded` odmah po otpremanju, da se obrišu i kad nešto kasnije padne.
 */
async function seedStorageImages(fx: Fixture, page: Page, venueId: string, uploaded: string[], from = 0): Promise<void> {
  const cats = await fx.admin.from("categories").select("id").eq("venue_id", venueId).order("position").range(from, from + STORAGE_CARDS - 1);
  expect(cats.error).toBeNull();
  const [portrait, landscape] = await compressAsUpload(page, [[1067, 1600], [1600, 1067]]);
  expect([portrait.width, portrait.height]).toEqual([1067, 1067]);
  expect([landscape.width, landscape.height]).toEqual([1600, 1067]);
  for (const [i, cat] of cats.data!.entries()) {
    const objectPath = `${venueId}/categories/${cat.id}-${crypto.randomUUID()}.webp`;
    await upload(fx, objectPath, i === 1 ? landscape : portrait, uploaded);
    const upd = await fx.admin.from("categories").update({ image_url: objectPath }).eq("id", cat.id);
    expect(upd.error).toBeNull();
  }
  console.log(`AS-119 Storage slike: ${cats.data!.length} (uspravna ${bytes(portrait)} B, druga položena ${bytes(landscape)} B)`);
}

/** Foto logo, otpremljen kao iz podešavanja lokala (ista kompresija, bez isijecanja, najduža strana 1600 px). */
async function seedLogo(fx: Fixture, page: Page, venueId: string, uploaded: string[], size: [number, number]): Promise<void> {
  const [logo] = await compressAsUpload(page, [size], {}, 24);
  expect([logo.width, logo.height]).toEqual(size);
  const objectPath = `${venueId}/logo/${crypto.randomUUID()}.webp`;
  await upload(fx, objectPath, logo, uploaded);
  const upd = await fx.admin.from("venues").update({ logo_url: objectPath }).eq("id", venueId);
  expect(upd.error).toBeNull();
  console.log(`AS-119 logo ${size.join("x")}: ${bytes(logo)} B`);
}

/** Zrno kojim 256 px varijanta otpremljene fotografije teži oko 15 KB (kao najteža slika galerije). */
const DETAIL_NOISE = 24;
const DETAILED_CARDS = 9;

/** F228: svih devet krugova prvog ekrana su detaljne fotografije koje je vlasnik otpremio. */
async function seedDetailedPhotos(fx: Fixture, page: Page, venueId: string, uploaded: string[]): Promise<void> {
  const cats = await fx.admin.from("categories").select("id").eq("venue_id", venueId).order("position").limit(DETAILED_CARDS);
  expect(cats.error).toBeNull();
  const [photo] = await compressAsUpload(page, [[1067, 1067]], undefined, DETAIL_NOISE);
  for (const cat of cats.data!) {
    const objectPath = `${venueId}/categories/${cat.id}-${crypto.randomUUID()}.webp`;
    await upload(fx, objectPath, photo, uploaded);
    const upd = await fx.admin.from("categories").update({ image_url: objectPath }).eq("id", cat.id);
    expect(upd.error).toBeNull();
  }
  console.log(`AS-119 detaljne slike: ${cats.data!.length} po ${bytes(photo)} B`);
}

/** Meni koji se otvara na Hrani: kategorije iz seedMenu su Hrana, a Piće ima tri svoje i po redu je prije njih. */
async function openOnHrana(fx: Fixture, venueId: string): Promise<void> {
  const drinks = ["kafa", "pivo", "sokovi"].map((k, i) => ({ venue_id: venueId, name: `Piće ${k}`, position: 100 + i, image_url: `/galerija/${k}.webp`, menu_group: "pice" }));
  const c = await fx.admin.from("categories").insert(drinks).select("id");
  expect(c.error).toBeNull();
  const p = await fx.admin.from("products").insert(c.data!.map((cat, i) => ({ venue_id: venueId, category_id: cat.id as string, name: `Napitak ${i + 1}`, price: 2, position: i })));
  expect(p.error).toBeNull();
  const v = await fx.admin.from("venues").update({ first_menu_group: "hrana" }).eq("id", venueId);
  expect(v.error).toBeNull();
}

async function setImage(fx: Fixture, venueId: string, value: (categoryId: string) => string | null, first = 0, last = GALLERY.length - 1) {
  const cats = await fx.admin.from("categories").select("id").eq("venue_id", venueId).order("position").range(first, last);
  expect(cats.error).toBeNull();
  for (const cat of cats.data!) {
    const upd = await fx.admin.from("categories").update({ image_url: value(cat.id as string) }).eq("id", cat.id);
    expect(upd.error).toBeNull();
  }
}

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", cdpNetworkConditions());
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: SLOW_4G.cpuSlowdown });
  return cdp;
}

type LcpSample = { lcp: number; firstImageEnd: number | null; element: string; ttfb: number; image: string; requests: string };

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
    // F201: vrijeme svakog zahtjeva (početak/prvi bajt/kraj u ms, bajtovi), da se i usamljeni spori uzorak može objasniti
    const line = (e: PerformanceResourceTiming) => {
      const u = new URL(e.name);
      const file = decodeURIComponent(u.searchParams.get("url") ?? u.pathname).split("/").pop();
      return `${file} ${Math.round(e.startTime)}/${Math.round(e.responseStart)}/${Math.round(e.responseEnd)} ${e.transferSize}B`;
    };
    const requests = [nav, ...(performance.getEntriesByType("resource") as PerformanceResourceTiming[])].map(line).join("; ");
    // F216: do kad je stigla slika prve kategorije (krugovi su mali, pa LCP može biti i tekst zaglavlja)
    const first = document.querySelector<HTMLImageElement>("[data-testid='category-image']");
    const firstImageEnd = first ? (performance.getEntriesByName(first.currentSrc)[0] as PerformanceResourceTiming | undefined)?.responseEnd ?? null : null;
    return { lcp: w.__lcp, firstImageEnd, element: w.__lcpElement, ttfb: nav.responseStart - nav.requestStart, image, requests };
  });
}

test.describe("F089 guest menu performance", () => {
  /** Jedan meni: hladni i tri topla pristupa, najgori mora biti ispod budžeta. `lcp` mora biti dio adrese LCP elementa. */
  type Menu = {
    name: string;
    /** F228: oštriji ekran od Pixel 7 (2,625). */
    dpr?: number;
    /** F228: bez zagrijavanja poslije otpremanja i samo jedan uzorak, prvi gost. */
    unwarmed?: boolean;
    /** F230: prvi upit u bazu kasni ovoliko; mjeri se samo taj prvi gost. */
    dbDelayMs?: number;
    products?: Parameters<typeof seedMenu>[2];
    seed: (ctx: { fx: Fixture; page: Page; venueId: string; uploaded: string[] }) => Promise<{ lcp?: (venueId: string) => string; table?: string; lcpIsText?: boolean } | void>;
  };
  const cardImages = (venueId: string) => `${BUCKET}/${venueId}/categories/`;
  const MENUS: Menu[] = [
    {
      name: "test_AS_119_menu_lcp_under_3s_on_simulated_mobile_4g",
      seed: async ({ fx, page, venueId, uploaded }) => {
        await seedStorageImages(fx, page, venueId, uploaded);
        return { lcp: cardImages };
      },
    },
    {
      name: "test_AS_119_menu_lcp_under_3s_when_first_category_has_no_image",
      seed: async ({ fx, page, venueId, uploaded }) => {
        await setImage(fx, venueId, () => null, 0, 0);
        await seedStorageImages(fx, page, venueId, uploaded, 1);
        return { lcp: cardImages };
      },
    },
    {
      name: "test_AS_119_menu_lcp_under_3s_with_a_1600px_photo_logo",
      seed: async ({ fx, page, venueId, uploaded }) => {
        await seedStorageImages(fx, page, venueId, uploaded);
        await seedLogo(fx, page, venueId, uploaded, [1600, 1200]);
        return { lcp: cardImages };
      },
    },
    {
      name: "test_AS_119_menu_lcp_under_3s_without_any_image",
      seed: async ({ fx, venueId }) => {
        await setImage(fx, venueId, () => null);
      },
    },
    {
      name: "test_AS_119_menu_lcp_under_3s_without_category_images_with_a_wide_logo",
      seed: async ({ fx, page, venueId, uploaded }) => {
        await setImage(fx, venueId, () => null);
        // kratak naziv (test-lcp): tada je široki logo najveći element prvog ekrana (najteži slučaj za logo niskog prioriteta)
        await seedLogo(fx, page, venueId, uploaded, [1600, 300]);
        return { lcp: (id) => `${BUCKET}/${id}/logo/` };
      },
    },
    {
      name: "test_AS_119_menu_lcp_under_3s_when_first_image_is_broken",
      seed: async ({ fx, page, venueId, uploaded }) => {
        // putanja bez objekta u Storage-u (obrisan fajl)
        await setImage(fx, venueId, (id) => `${venueId}/categories/${id}-${crypto.randomUUID()}.webp`, 0, 0);
        await seedStorageImages(fx, page, venueId, uploaded, 1);
        return { lcp: cardImages };
      },
    },
    {
      name: "test_AS_119_menu_lcp_under_3s_with_longest_venue_and_table_names",
      seed: async ({ fx, page, venueId, uploaded }) => {
        await seedStorageImages(fx, page, venueId, uploaded);
        const upd = await fx.admin.from("venues").update({ name: `test-e2e-f203 ${fx.sfx} ${"Ugostiteljska radnja ".repeat(8)}`.slice(0, 120).trim() }).eq("id", venueId);
        expect(upd.error).toBeNull();
        // F216: slike su mali krugovi, pa je kod ovako dugog naziva najveći element prvog ekrana tekst zaglavlja
        return { lcpIsText: true, table: "Bašta iza ugla pored fontane ".repeat(3).slice(0, 80).trim() };
      },
    },
    {
      name: "test_AS_119_menu_lcp_under_3s_on_dpr3_with_nine_detailed_uploaded_photos",
      dpr: 3,
      products: { varied: true, perCategory: 25 },
      seed: async ({ fx, page, venueId, uploaded }) => {
        await seedDetailedPhotos(fx, page, venueId, uploaded);
        await seedLogo(fx, page, venueId, uploaded, [1600, 1200]);
        return { lcp: cardImages };
      },
    },
    {
      name: "test_AS_119_menu_lcp_under_3s_on_dpr3_when_the_menu_opens_on_hrana",
      dpr: 3,
      products: { varied: true, perCategory: 25, group: "hrana" },
      seed: async ({ fx, page, venueId, uploaded }) => {
        await openOnHrana(fx, venueId);
        await seedDetailedPhotos(fx, page, venueId, uploaded);
        await seedLogo(fx, page, venueId, uploaded, [1600, 1200]);
        return { lcp: cardImages };
      },
    },
    {
      name: "test_AS_119_unwarmed_first_guest_lcp_under_3s_on_dpr3_with_nine_detailed_photos",
      dpr: 3,
      unwarmed: true,
      products: { varied: true, perCategory: 25 },
      seed: async ({ fx, page, venueId, uploaded }) => {
        await seedDetailedPhotos(fx, page, venueId, uploaded);
        await seedLogo(fx, page, venueId, uploaded, [1600, 1200]);
        return { lcp: cardImages };
      },
    },
    {
      // F230: na produkciji je prvi poziv poslije objave trajao 1144 i 1257 ms (F228)
      name: "test_AS_119_menu_lcp_under_3s_when_the_first_database_call_is_slow",
      dbDelayMs: 1100,
      seed: async ({ fx, page, venueId, uploaded }) => {
        await seedStorageImages(fx, page, venueId, uploaded);
        await seedLogo(fx, page, venueId, uploaded, [1600, 1200]);
        return { lcp: cardImages };
      },
    },
  ];

  for (const menu of MENUS) {
    test(menu.name, async ({ page: basePage, browser, baseURL, contextOptions }) => {
      test.setTimeout(300_000);
      // nad već objavljenom adresom se baza ne može usporiti
      test.skip(!!menu.dbDelayMs && !!process.env.PLAYWRIGHT_BASE_URL, "kašnjenje baze postoji samo lokalno");
      const delayUrl = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/__delay`;
      // F228: gušći ekran traži novi kontekst istog (Pixel 7) profila
      const sharp = menu.dpr
        ? await browser.newContext({ ...contextOptions, ...devices["Pixel 7"], deviceScaleFactor: menu.dpr, baseURL, ignoreHTTPSErrors: !process.env.PLAYWRIGHT_BASE_URL })
        : null;
      const page = sharp ? await sharp.newPage() : basePage;
      const fx = new Fixture(adminClient(), uniqueSuffix());
      const uploaded: string[] = [];
      try {
        const venueId = await fx.venue("perf-f089");
        await seedMenu(fx, venueId, menu.products);
        // F216: naziv kao u stvarnom lokalu; uz dug testni naziv tekst zaglavlja bi bio veći od okrugle slike
        expect((await fx.admin.from("venues").update({ name: "test-lcp" }).eq("id", venueId)).error).toBeNull();
        const expected = await menu.seed({ fx, page, venueId, uploaded });
        const token = await tableToken(fx.admin, venueId);
        if (expected?.table) {
          const upd = await fx.admin.from("tables").update({ name: expected.table }).eq("venue_id", venueId);
          expect(upd.error).toBeNull();
        }
        await clearImageCache();
        const warmed = menu.unwarmed ? [] : await warmAsOwnerUpload(browser, baseURL!, uploaded);
        // F209: šta je meni stvarno tražio za otpremljene fajlove i da li je optimizator to već imao
        const served: { url: string; cache: string }[] = [];
        page.on("response", (r) => {
          const u = new URL(r.url());
          if (u.pathname === "/_next/image" && uploaded.some((p) => u.searchParams.get("url")?.endsWith(p)))
            served.push({ url: u.pathname + u.search, cache: r.headers()["x-vercel-cache"] ?? r.headers()["x-nextjs-cache"] ?? "?" });
        });
        await throttle(page);
        let delayedBefore = 0;
        if (menu.dbDelayMs) {
          const res = await fetch(`${delayUrl}?ms=${menu.dbDelayMs}`, { method: "POST" });
          expect(res.ok, "posrednik za kašnjenje baze ne radi (perf traži lokalni Supabase)").toBe(true);
          delayedBefore = ((await res.json()) as { delayed: number }).delayed;
        }
        // prvi (hladni) pristup i tri topla; ocjenjuje se najgori
        const samples: LcpSample[] = [];
        for (let i = 0; i < (menu.unwarmed || menu.dbDelayMs ? 1 : 4); i++) {
          await page.goto("about:blank");
          samples.push(await measureLcp(page, `/m/${token}`));
        }
        const times = samples.map((s) => Math.round(s.lcp));
        console.log(`AS-119 [${menu.name}] keš optimizatora za otpremljene slike: ${served.map((s) => `w=${new URL(s.url, "http://x").searchParams.get("w")} ${s.cache}`).join(", ") || "nema"}`);
        // meni ne smije tražiti varijantu otpremljene slike koju zagrijavanje ne pokriva
        for (const s of menu.unwarmed ? [] : served) expect(warmed.map((w) => decodeURIComponent(w))).toContain(decodeURIComponent(s.url.replace(/&dpl=[^&]+/, "")));
        console.log(`AS-119 [${menu.name}] DPR ${await page.evaluate(() => devicePixelRatio)}${menu.unwarmed ? ", NEZAGRIJAN uzorak" : ""} LCP uzorci (ms): ${times.join(", ")}`);
        console.log(`AS-119 LCP element (hladni): ${samples[0].element}; TTFB zahtjeva (ms): ${samples.map((s) => Math.round(s.ttfb)).join(", ")}`);
        console.log(`AS-119 LCP slika (hladni, ms): ${samples[0].image}`);
        samples.forEach((s, i) => console.log(`AS-119 zahtjevi uzorka ${i + 1}: ${s.requests}`));
        // slike iz Storage-a stvarno stižu kroz optimizator (nisu slomljene), a LCP element je očekivana
        // F216: krugovi prvog ekrana su iste veličine (razlikuju se za koji piksel), pa LCP može biti bilo koja od tih slika
        const lcpPart = expected?.lcp === cardImages ? /_next\/image\?url=.*(\/galerija\/|\/categories\/)/ : expected?.lcp?.(venueId);
        if (lcpPart) for (const s of samples) expect(decodeURIComponent(s.element)).toMatch(lcpPart);
        // F216: i kad je LCP tekst, slika prve kategorije mora stići unutar istog budžeta
        const imageEnds = samples.flatMap((s) => (s.firstImageEnd === null ? [] : [Math.round(s.firstImageEnd)]));
        console.log(`AS-119 [${menu.name}] prva slika kategorije stigla (ms): ${imageEnds.join(", ") || "nema slike"}`);
        if (imageEnds.length) expect(Math.max(...imageEnds), `prva slika ${imageEnds.join(", ")} ms`).toBeLessThan(LCP_BUDGET_MS);
        if (expected?.lcp === cardImages || expected?.lcpIsText) {
          const first = page.getByTestId("category-image").first();
          expect(decodeURIComponent((await first.getAttribute("src")) ?? "")).toContain(uploaded[0]);
          await expect.poll(() => first.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
        }
        // meni zauzima cijelu širinu telefona (širina ne smije zavisiti od izabrane slike)
        const width = await page.getByTestId("category-grid").evaluate((el) => [el.getBoundingClientRect().width, window.innerWidth]);
        expect(width[0]).toBeGreaterThan(width[1] - 48);
        if (menu.dbDelayMs) {
          // dokaz da je upit menija stvarno čekao
          expect(((await (await fetch(delayUrl)).json()) as { delayed: number }).delayed).toBe(delayedBefore + 1);
        }
        // dokaz da je usporenje mreže stvarno primijenjeno
        expect(samples[0].ttfb).toBeGreaterThanOrEqual(SLOW_4G.latencyMs);
        expect(Math.max(...times), `LCP uzorci ${times.join(", ")} ms`).toBeLessThan(LCP_BUDGET_MS);
      } finally {
        await sharp?.close();
        if (uploaded.length) expect((await fx.admin.storage.from(BUCKET).remove(uploaded)).error).toBeNull();
        await fx.cleanup();
      }
    });
  }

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
