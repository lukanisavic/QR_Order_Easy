// F212: animacija lokala, telefon, učitavanje i smanjeno kretanje u pravom pregledniku.
import { expect, test, type Page } from "@playwright/test";

const skipIntro = (page: Page) => page.addInitScript(() => localStorage.setItem("qoe-intro", "1"));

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
      await skipIntro(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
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
    await skipIntro(page);
    await page.goto("/");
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
  test("test_AS_005_clicking_each_step_row_shows_its_phone_screen", async ({ page }) => {
    await skipIntro(page);
    await page.goto("/");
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

test.describe("AS-196 učitavanje", () => {
  test("test_AS_196_first_visit_only_and_page_fully_visible_within_two_seconds", async ({ page }) => {
    await page.addInitScript(() => {
      new MutationObserver((_, o) => {
        if (document.querySelector("#qoe-intro[data-play]")) {
          (window as unknown as { introSeen: boolean }).introSeen = true;
          o.disconnect();
        }
      }).observe(document, { subtree: true, attributes: true, childList: true });
    });
    const seen = () => page.evaluate(() => Boolean((window as unknown as { introSeen?: boolean }).introSeen));
    const layer = page.locator("#qoe-intro");
    await page.goto("/"); // zagrijavanje dev servera se ne mjeri
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "commit" });
    await page.waitForFunction(() => performance.now() >= 2000 && document.querySelector("h1"));
    await expect(layer).toBeHidden({ timeout: 100 });
    // klik prolazi do stranice
    expect(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest("#qoe-intro"))).toBeNull();
    await page.reload();
    expect(await seen()).toBe(false);
    await expect(layer).toBeHidden();
    await expect(layer).not.toHaveAttribute("data-play");
  });

  test("test_AS_196_first_visit_animation_actually_plays", async ({ page }) => {
    await page.goto("/"); // zagrijavanje
    await page.evaluate(() => localStorage.clear());
    await page.addInitScript(() => {
      (window as unknown as { __plays: number[] }).__plays = [];
      new MutationObserver(() => {
        const o = document.querySelector<HTMLElement>("#qoe-intro[data-play]");
        if (o) (window as unknown as { __plays: number[] }).__plays.push(performance.now() + parseFloat(o.style.getPropertyValue("--intro-ms")));
      }).observe(document, { subtree: true, attributes: true, childList: true });
    });
    await page.reload();
    const ends = await page.evaluate(() => (window as unknown as { __plays: number[] }).__plays);
    // na sporom stroju (stranica stigne poslije 1,3 s) animacija se namjerno preskače
    const arrived = await page.evaluate(() => (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).responseEnd);
    test.skip(ends.length === 0 && arrived > 1200, "stranica presporo stigla za animaciju");
    expect(ends.length).toBeGreaterThan(0);
    expect(ends[0]).toBeLessThanOrEqual(2000);
  });

  test("test_AS_196_not_on_guest_menu_login_or_register", async ({ page }) => {
    for (const path of ["/m/nepostojeci-token", "/prijava", "/registracija"]) {
      await page.goto(path);
      await expect(page.locator("#qoe-intro"), path).toHaveCount(0);
    }
  });

  test("test_AS_196_without_javascript_content_is_visible_and_nothing_covers_it", async ({ browser, baseURL }) => {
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
