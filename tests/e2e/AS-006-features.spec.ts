import { expect, test } from "@playwright/test";

test.describe("features", () => {
  test("test_AS_006_landing_lists_all_five_features", async ({ page }) => {
    await page.goto("/");
    const section = page.getByRole("region", { name: "Šta dobijate" });
    await expect(section.getByRole("listitem")).toHaveCount(5);
    for (const name of ["Digitalni meni", "QR kodovi po stolu", "Porudžbine uživo", "Statistika", "Nalozi za zaposlene"]) {
      await expect(section.getByRole("heading", { name })).toBeVisible();
    }
  });
});
