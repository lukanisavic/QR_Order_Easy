// F212: animacija lokala, telefon, učitavanje (AS-209; AS-196 povučen) i smanjeno kretanje u pravom pregledniku.
import { expect, test, type Page } from "@playwright/test";

/** Otvori početnu i sačekaj da animacija učitavanja prođe (prikazuje se pri svakom otvaranju). */
const open = async (page: Page) => {
  await page.goto("/");
  await expect(page.locator("#qoe-intro")).toBeHidden();
};

/** Broji pokretanja animacije u dokumentu; __plays su trenuci kraja u ms od navigacije. */
const watchIntro = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __plays: number[] };
    w.__plays = [];
    let playing = false;
    new MutationObserver(() => {
      const o = document.querySelector<HTMLElement>("#qoe-intro[data-play]");
      if (o && !playing) w.__plays.push(performance.now() + parseFloat(o.style.getPropertyValue("--intro-ms")));
      playing = Boolean(o);
    }).observe(document, { subtree: true, attributes: true, childList: true });
  });
const plays = (page: Page) => page.evaluate(() => (window as unknown as { __plays: number[] }).__plays);

/** Na sporom stroju (stranica stigne poslije 1,2 s) animacija se namjerno preskače. */
const skipIfSlow = async (page: Page) => {
  const arrived = await page.evaluate(() => (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).responseEnd);
  test.skip((await plays(page)).length === 0 && arrived > 1200, "stranica presporo stigla za animaciju");
};

/** Sudari vidljivih oblačića međusobno i vidljivog konobara sa stolovima/oblačićima, mjereno na ekranu. */
const collisions = (page: Page) =>
  page.evaluate(() => {
    const svg = [...document.querySelectorAll<SVGSVGElement>("svg[data-scene-layout]")].find((s) => s.getBoundingClientRect().width > 0)!;
    const scene = document.querySelector("[data-testid='venue-stage']")!.getAttribute("data-scene")!;
    const box = (e: Element) => e.getBoundingClientRect();
    const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const bubbles = [...svg.querySelectorAll(`[data-bubble-state="${scene}"] rect`)].map(box);
    const tables = [...svg.querySelectorAll("[data-table] ellipse[rx='56']")].map(box);
    const waiter = box(svg.querySelector(`[data-waiter="${scene}"] .scene-walk`)!);
    const out: string[] = [];
    bubbles.forEach((a, i) => bubbles.slice(i + 1).forEach((b) => hit(a, b) && out.push("oblačić-oblačić")));
    bubbles.forEach((b) => hit(b, waiter) && out.push("konobar-oblačić"));
    tables.forEach((t) => hit(t, waiter) && out.push("konobar-stol"));
    return out;
  });

test.describe("AS-195 animacija lokala", () => {
  for (const width of [375, 1280]) {
    test(`test_AS_195_AS_022_scene_states_bubbles_and_waiter_path_${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page);
      const stage = page.getByTestId("venue-stage");
      await stage.scrollIntoViewIfNeeded();
      await expect(stage).toHaveAttribute("data-running", "true");
      for (const [state, name] of [["after", "Sa QR Order Easy"], ["before", "Prije"]] as const) {
        const button = stage.getByRole("button", { name });
        await button.click();
        await expect(stage).toHaveAttribute("data-scene", state);
        await expect(button).toHaveAttribute("aria-pressed", "true");
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        // ručno premotaj hod kroz cijelu petlju
        for (let i = 0; i < 40; i++) {
          await page.evaluate((f) => {
            for (const a of document.getAnimations()) {
              if (!(a instanceof CSSAnimation) || !a.animationName.startsWith("walk-")) continue;
              a.pause();
              a.currentTime = (a.effect!.getTiming().duration as number) * f;
            }
          }, i / 40);
          expect(await collisions(page), `${state} ${i}/40`).toEqual([]);
        }
      }
      // tekst u oblačiću čitljiv na ovoj širini
      const font = await page.evaluate(() => {
        const t = [...document.querySelectorAll<SVGTextElement>("svg[data-scene-layout] text")].find((e) => e.getBoundingClientRect().width > 0)!;
        return parseFloat(t.getAttribute("font-size")!) * t.getScreenCTM()!.a;
      });
      expect(font).toBeGreaterThanOrEqual(12.5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    });
  }

  test("test_AS_195_switches_by_itself_until_a_button_is_chosen_with_the_keyboard", async ({ page }) => {
    await open(page);
    const stage = page.getByTestId("venue-stage");
    await stage.scrollIntoViewIfNeeded();
    await expect(stage).toHaveAttribute("data-scene", "after", { timeout: 8000 });
    await stage.getByRole("button", { name: "Prije" }).focus();
    await page.keyboard.press("Enter");
    await expect(stage).toHaveAttribute("data-scene", "before");
    await page.waitForTimeout(6500);
    await expect(stage).toHaveAttribute("data-scene", "before");
    await expect(stage.getByRole("heading", { name: "Puna terasa, a jedan konobar." })).toBeVisible();
  });
});

test.describe("AS-005 telefon", () => {
  test("test_AS_005_phone_switches_about_every_two_and_a_half_seconds", async ({ page }) => {
    await open(page);
    const section = page.getByRole("region", { name: "Kako funkcioniše" });
    await section.scrollIntoViewIfNeeded();
    const shown = section.locator('[data-phone-screen][data-shown="true"]');
    await expect(shown).toHaveCSS("transition-duration", "0.2s");
    const changes = await page.evaluate(
      () =>
        new Promise<number[]>((done) => {
          const times: number[] = [];
          new MutationObserver((records) => {
            if (records.some((r) => (r.target as Element).getAttribute("data-shown") === "true")) times.push(performance.now());
            if (times.length === 3) done(times);
          }).observe(document.querySelector("#how-it-works")!, { subtree: true, attributes: true, attributeFilter: ["data-shown"] });
        }),
    );
    for (const gap of [changes[1] - changes[0], changes[2] - changes[1]]) {
      expect(gap).toBeGreaterThan(2200);
      expect(gap).toBeLessThan(3000);
    }
  });

  test("test_AS_005_clicking_each_step_row_shows_its_phone_screen", async ({ page }) => {
    await open(page);
    const section = page.getByRole("region", { name: "Kako funkcioniše" });
    await section.scrollIntoViewIfNeeded();
    const rows = section.getByRole("listitem");
    for (const [i, key] of ["scan", "choose", "order", "receive"].entries()) {
      // klik bilo gdje u redu (ne samo na naslov) bira korak
      await rows.nth(i).click({ position: { x: 200, y: 70 } });
      await expect(section.locator(`[data-phone-screen="${key}"]`)).toBeVisible();
      await expect(section.locator("[data-phone-screen]:visible")).toHaveCount(1);
    }
  });
});

test.describe("AS-209 učitavanje", () => {
  const layer = (page: Page) => page.locator("#qoe-intro");

  test("test_AS_209_plays_on_every_opening_and_reload_and_page_is_usable_within_two_seconds", async ({ page }) => {
    await page.goto("/"); // zagrijavanje dev servera se ne mjeri
    await page.evaluate(() => localStorage.setItem("qoe-intro", "1")); // oznaka ranije verzije
    await watchIntro(page);
    for (const [i, open] of [() => page.reload(), () => page.goto("/"), () => page.reload()].entries()) {
      await open();
      await skipIfSlow(page);
      await expect.poll(() => plays(page).then((p) => p.length), { message: `otvaranje ${i + 1}` }).toBe(1);
      expect((await plays(page))[0]).toBeLessThanOrEqual(2000);
      await page.waitForFunction(() => performance.now() >= 2000);
      await expect(layer(page)).toBeHidden({ timeout: 100 });
      // klik prolazi do stranice
      expect(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest("#qoe-intro"))).toBeNull();
      expect(await page.evaluate(() => localStorage.getItem("qoe-intro"))).toBeNull();
    }
  });

  test("test_AS_209_language_change_and_in_page_link_do_not_replay", async ({ page, context }) => {
    await watchIntro(page);
    await page.goto("/");
    await skipIfSlow(page);
    await expect(layer(page)).toBeHidden();
    const before = (await plays(page)).length;
    await page.evaluate(() => ((window as unknown as { sameDocument: boolean }).sameDocument = true));
    const same = () => page.evaluate(() => (window as unknown as { sameDocument?: boolean }).sameDocument);
    for (const lang of ["en", "sr"]) {
      await page.locator(`header button[lang="${lang}"]`).click();
      await expect(page.locator("html")).toHaveAttribute("lang", new RegExp(`^${lang}`));
      await expect(page.locator(`header button[lang="${lang}"]`)).toHaveCount(0);
    }
    await page.locator('header a[href="#pricing"]').click();
    await expect.poll(() => new URL(page.url()).hash).not.toBe("");
    await page.waitForTimeout(500);
    expect(await same()).toBe(true);
    expect((await plays(page)).length).toBe(before);
    await expect(layer(page)).not.toHaveAttribute("data-play");
    await context.clearCookies();
  });

  test("test_AS_209_back_to_the_page_from_the_browser_cache_does_not_replay", async ({ page }) => {
    await watchIntro(page);
    await page.goto("/");
    await skipIfSlow(page);
    await expect(layer(page)).toBeHidden();
    await page.goto("/prijava");
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // pregledač ili vrati isti dokument (bfcache) ili ga učita iz keša kao "back_forward"
    const restored = await page.evaluate(() => (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).type);
    if (restored === "back_forward") expect(await plays(page)).toEqual([]);
    await expect(layer(page)).not.toHaveAttribute("data-play");
    await expect(layer(page)).toBeHidden();
  });

  test("test_AS_209_not_on_guest_menu_login_or_register", async ({ page }) => {
    for (const path of ["/m/nepostojeci-token", "/prijava", "/registracija"]) {
      await page.goto(path);
      await expect(page.locator("#qoe-intro"), path).toHaveCount(0);
    }
  });

  test("test_AS_209_without_javascript_content_is_visible_and_nothing_covers_it", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator("#qoe-intro")).toBeHidden();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Puna terasa, a jedan konobar." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Svi su poručili, a niko nije mahao." })).toBeVisible();
    for (const li of await page.getByTestId("how-it-works-steps").getByRole("listitem").all()) await expect(li).toHaveCSS("opacity", "1");
    await context.close();
  });
});

test.describe("AS-197 smanjeno kretanje", () => {
  test("test_AS_197_nothing_animates_and_all_content_is_available", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("#qoe-intro")).toBeHidden();
    await expect(page.locator("#qoe-intro")).not.toHaveAttribute("data-play");
    const stage = page.getByTestId("venue-stage");
    await stage.scrollIntoViewIfNeeded();
    const running = () =>
      page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.playState === "running").map((a) => (a as CSSAnimation).animationName));
    expect(await running()).toEqual([]);
    await page.waitForTimeout(6500);
    await expect(stage).toHaveAttribute("data-scene", "before");
    await stage.getByRole("button", { name: "Sa QR Order Easy" }).click();
    await expect(stage.getByRole("heading", { name: "Svi su poručili, a niko nije mahao." })).toBeVisible();
    await page.locator("#how-it-works").scrollIntoViewIfNeeded();
    await page.waitForTimeout(4000);
    await expect(page.locator('[data-phone-screen="scan"]')).toBeVisible();
    expect(await running()).toEqual([]);
  });
});
