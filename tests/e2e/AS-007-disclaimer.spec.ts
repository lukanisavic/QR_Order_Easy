import { expect, test } from "@playwright/test";

test.describe("disclaimer", () => {
  test("test_AS_007_landing_states_no_receipts_no_cash_register_replacement", async ({ page }) => {
    await page.goto("/");
    const section = page.getByRole("region", { name: "Ne zamjenjuje kasu" });
    await expect(section).toBeVisible();
    await expect(section).toContainText("ne izdaje račune");
    await expect(section).toContainText("ne zamjenjuje kasu");
  });
});
