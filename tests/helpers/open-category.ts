import { expect, type Page } from "@playwright/test";

/** Otvara prvu karticu kategorije na gostovom meniju (F149); ponavlja klik dok React ne hidrira stranicu. */
export async function openCategory(page: Page, name?: string) {
  const card = name
    ? page.getByTestId("guest-category").filter({ hasText: name })
    : page.getByTestId("guest-category").first();
  await expect(async () => {
    // F162: poslije osvježavanja unutar kategorije stranica sama vrati kategoriju iz istorije
    if (await page.getByTestId("category-back").isVisible()) return;
    await card.click({ timeout: 2_000 });
    await expect(page.getByTestId("category-back")).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}

/** F216: „Pozovi konobara“ je ekran stavke Konobar u donjoj traci; ponavlja klik dok React ne hidrira stranicu. */
export async function openWaiter(page: Page) {
  await expect(async () => {
    if (await page.getByTestId("call-waiter").isVisible()) return;
    await page.getByTestId("tab-waiter").click({ timeout: 2_000 });
    await expect(page.getByTestId("call-waiter")).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
}
