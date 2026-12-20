import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, suffix } from "../helpers/guest-e2e";

/** F055: isključivanje zvuka (AS-126) i jačina koja se pamti na uređaju (AS-127). */
test("test_AS_126_AS_127_mute_and_volume_survive_reload", async ({ browser }, info) => {
  test.setTimeout(120_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const ctx = await browser.newContext();
  try {
    const vid = await fx.venue("A");
    const email = await fx.user("st", "staff", vid);
    const page = await ctx.newPage();
    await login(page, email);
    await expect(page).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    const status = page.getByTestId("sound-status");

    await page.getByRole("button", { name: "Uključi zvuk" }).click();
    await expect(status).toHaveAttribute("data-sound", "on", { timeout: 10_000 });

    // AS-127: jačina se mijenja i pamti
    const slider = page.getByTestId("sound-volume");
    await slider.fill("40");
    await expect(slider).toHaveValue("40");
    await page.reload();
    await page.getByRole("button", { name: "Uključi zvuk" }).click();
    await expect(page.getByTestId("sound-volume")).toHaveValue("40", { timeout: 10_000 });

    // AS-126: isključivanje ostaje i poslije osvježavanja
    await page.getByTestId("sound-mute").click();
    await expect(status).toHaveAttribute("data-sound", "muted");
    await page.reload();
    await expect(page.getByTestId("sound-status")).toHaveAttribute("data-sound", "muted", { timeout: 30_000 });
    await expect(page.getByTestId("sound-status")).toContainText("Zvuk je isključen");
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: "missions/20261212-224210/handoffs/evidence/F055-sound-muted.png" });
    await page.getByTestId("sound-unmute").click();
    await expect(page.getByTestId("sound-status")).toHaveAttribute("data-sound", "on", { timeout: 10_000 });
  } finally {
    await ctx.close();
    await fx.cleanup();
  }
});
