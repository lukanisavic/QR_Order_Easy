import { expect, test } from "@playwright/test";

test.describe("pricing", () => {
  test("test_AS_010_AS_011_AS_012_landing_pricing_section", async ({ page }) => {
    await page.goto("/");
    const section = page.getByRole("region", { name: "Cijena" });
    await expect(section).toBeVisible();
    await expect(section.getByTestId("pricing-price")).toBeVisible();
    // cijena je u eurima (znak €) ili, ako nije podešena, "Cijena na upit" bez izmišljenog iznosa
    await expect(section.getByTestId("pricing-price")).toContainText(/€|Cijena na upit/);
    await expect(section.getByTestId("pricing-trial")).toContainText("Prvih 30 dana besplatno");
    await expect(section.getByTestId("pricing-payment")).toContainText("ne plaća u aplikaciji");
    await expect(section.getByTestId("pricing-payment")).toContainText("Instagram");
  });
});
