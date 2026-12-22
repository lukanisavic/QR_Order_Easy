import { expect, test } from "@playwright/test";

test.describe("how it works", () => {
  test("test_AS_005_steps_animate_in_when_section_scrolls_into_view", async ({ page }) => {
    await page.goto("/");
    const list = page.getByTestId("how-it-works-steps");
    await expect(list).toHaveAttribute("data-state", "idle");
    await list.scrollIntoViewIfNeeded();
    await expect(list).toHaveAttribute("data-state", "playing");
    const items = list.getByRole("listitem");
    await expect(items).toHaveCount(4);
    for (const li of await items.all()) await expect(li).toHaveCSS("opacity", "1", { timeout: 6000 });
    await expect(items.nth(0)).toContainText("Skeniraj QR");
    await expect(items.nth(3)).toContainText("Osoblje dobija porudžbinu");
  });

  test("test_AS_005_reduced_motion_shows_all_steps_immediately", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    for (const li of await page.getByTestId("how-it-works-steps").getByRole("listitem").all()) {
      await expect(li).toHaveCSS("opacity", "1");
    }
  });
});
