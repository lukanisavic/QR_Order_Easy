import { expect, test } from "@playwright/test";

test.describe("faq", () => {
  test("test_AS_008_AS_009_faq_receipt_question_opens_and_closes", async ({ page }) => {
    await page.goto("/");
    const section = page.getByRole("region", { name: "Česta pitanja" });
    await expect(section).toBeVisible();
    const item = section.getByTestId("faq-item-receipt");
    await expect(item).toContainText("i dalje izdaje račun kao i do sada");
    const answer = item.locator("p");
    await expect(item).not.toHaveAttribute("open", "");
    await expect(answer).toBeHidden(); // zatvoreno pitanje ne prikazuje odgovor
    await item.locator("summary").click();
    await expect(item).toHaveAttribute("open", "");
    await expect(answer).toBeVisible();
    await item.locator("summary").click();
    await expect(item).not.toHaveAttribute("open", "");
    await expect(answer).toBeHidden();
  });
});
