import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

const EVIDENCE = "missions/20261212-224210/handoffs/F085-evidence";
const WIDTHS = [360, 375, 390, 1280];

// Svi vidljivi elementi koje korisnik dodiruje, osim skrivene zamke za botove.
async function smallTapTargets(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll("a[href], button, input, textarea, summary").forEach((el) => {
      if (el.closest("[aria-hidden='true']")) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (r.height < 43.5 || r.width < 43.5) {
        out.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 30)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    });
    return out;
  });
}

test.describe("AS-022 landing nema horizontalni skrol i koristi se na telefonu", () => {
  for (const width of WIDTHS) {
    for (const lang of ["sr", "en"] as const) {
      test(`test_AS_022_no_horizontal_scroll_and_tap_targets_${width}px_${lang}`, async ({ page, context, baseURL }) => {
        await context.addCookies([{ name: "NEXT_LOCALE", value: lang, url: baseURL! }]);
        await page.setViewportSize({ width, height: 800 });
        await page.goto("/");
        // otvori sva pitanja da se izmjeri i sadržaj harmonike
        await page.locator("details > summary").evaluateAll((els) => els.forEach((e) => (e.parentElement as HTMLDetailsElement).setAttribute("open", "")));
        const overflow = await page.evaluate(() => ({
          doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          body: document.body.scrollWidth - document.documentElement.clientWidth,
        }));
        expect(overflow.doc).toBeLessThanOrEqual(0);
        expect(overflow.body).toBeLessThanOrEqual(0);
        // nijedan vidljiv element ne viri desno izvan ekrana
        const wide = await page.evaluate(() =>
          [...document.querySelectorAll("main *, header *")]
            .filter((el) => !el.closest("[aria-hidden='true']") && el.getBoundingClientRect().right > document.documentElement.clientWidth + 0.5)
            .map((el) => el.tagName.toLowerCase()),
        );
        expect(wide).toEqual([]);
        expect(await smallTapTargets(page)).toEqual([]);
        // font osnovnog teksta čitljiv (>= 14px)
        const tiny = await page.evaluate(() =>
          [...document.querySelectorAll("main p, main li, main summary, header a, header button")]
            .filter((el) => el.getBoundingClientRect().width > 0 && !el.closest("[aria-hidden='true']"))
            .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 14).map((el) => `${el.tagName} ${el.textContent?.slice(0, 20)}`),
        );
        expect(tiny).toEqual([]);
        if (lang === "sr") {
          mkdirSync(EVIDENCE, { recursive: true });
          await page.getByTestId("how-it-works-steps").scrollIntoViewIfNeeded();
          await page.waitForTimeout(2500);
          await page.screenshot({ path: `${EVIDENCE}/landing-${width}.png`, fullPage: true });
        }
      });
    }
  }

  test("test_AS_022_nav_usable_on_mobile_login_register_and_language", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 700 });
    await page.goto("/");
    const nav = page.getByRole("navigation");
    for (const name of ["Prijava", "Registracija", "English"]) {
      const el = nav.getByRole(name === "English" ? "button" : "link", { name });
      await expect(el).toBeInViewport();
    }
    await nav.getByRole("link", { name: "Prijava" }).click();
    await expect(page).toHaveURL(/\/prijava$/);
  });

  test("test_AS_022_how_it_works_shows_all_steps_with_reduced_motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    const steps = page.getByTestId("how-it-works-steps").locator("li");
    await steps.first().scrollIntoViewIfNeeded();
    const n = await steps.count();
    expect(n).toBeGreaterThan(0);
    for (let i = 0; i < n; i++) await expect(steps.nth(i)).toHaveCSS("opacity", "1");
  });
});

test.describe("AS-020 tamna tema sa narandžastom na telefonu", () => {
  test("test_AS_020_dark_background_and_orange_cta_at_375px", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const [r, g, b] = (bg.match(/[\d.]+/g) ?? []).map((v) => Number(v) / 255);
    expect(0.2126 * r + 0.7152 * g + 0.0722 * b).toBeLessThan(0.1);
    const cta = await page.getByRole("main").getByRole("link", { name: "Registruj svoj lokal" }).evaluate((el) => getComputedStyle(el).backgroundColor);
    const [cr, cg, cb] = (cta.match(/[\d.]+/g) ?? []).map(Number);
    expect(cr).toBeGreaterThan(200);
    expect(cr).toBeGreaterThan(cg);
    expect(cg).toBeGreaterThan(cb);
  });
});
