import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, suffix } from "../helpers/guest-e2e";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F060: istorija posluženih (AS-137) kroz pravi panel osoblja: 7 dana, stranice po 30, samo svoj lokal. */
test("test_AS_137_history_lists_served_orders_of_last_seven_days_newest_first_with_load_more", async ({ browser }, info) => {
  test.setTimeout(150_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const ctx = await browser.newContext();
  const token = "dev-f060-e2e-aaaa";
  try {
    const vidA = await fx.venue("A");
    const vidB = await fx.venue("B");
    const email = await fx.user("sa", "staff", vidA);
    const now = Date.now();
    const minutesAgo = (m: number) => new Date(now - m * 60_000).toISOString();
    const rows = Array.from({ length: 32 }, (_, i) => ({ venue_id: vidA, device_token: token, table_name: `Sto ${i + 1}`, status: "served" as const, served_at: minutesAgo(i + 1) }));
    const ins = await admin.from("orders").insert(rows).select("id, table_name");
    expect(ins.error).toBeNull();
    const old = await admin.from("orders").insert({ venue_id: vidA, device_token: token, table_name: "Staro", status: "served", served_at: minutesAgo(8 * 24 * 60) });
    const pending = await admin.from("orders").insert({ venue_id: vidA, device_token: token, table_name: "Aktivno" });
    const other = await admin.from("orders").insert({ venue_id: vidB, device_token: token, table_name: "Tuđi lokal", status: "served", served_at: minutesAgo(5) });
    expect(old.error).toBeNull();
    expect(pending.error).toBeNull();
    expect(other.error).toBeNull();
    const first = ins.data!.find((r) => r.table_name === "Sto 1")!;
    await admin.from("order_items").insert({ order_id: first.id, name_snapshot: "Kafa", quantity: 2, price_snapshot: 1.5, note: "bez šećera" });

    const page = await ctx.newPage();
    await login(page, email);
    await expect(page).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await page.getByRole("link", { name: "Istorija" }).click();
    await expect(page).toHaveURL(/\/osoblje\/istorija$/, { timeout: 30_000 });
    const cards = page.getByTestId("history-card");
    await expect(cards).toHaveCount(30, { timeout: 30_000 });
    await expect(cards.first().getByTestId("history-table")).toHaveText("Sto 1");
    await expect(cards.first().getByTestId("history-item")).toContainText("2× Kafa");
    await expect(cards.first().getByTestId("history-total")).toContainText("3,00 €");
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: "missions/20261212-224210/handoffs/evidence/F060-history.png" });
    await page.getByTestId("history-more").click();
    await expect(cards).toHaveCount(32, { timeout: 15_000 });
    await expect(page.getByTestId("history-more")).toHaveCount(0);
    const text = await page.getByTestId("history").innerText();
    expect(text).not.toContain("Staro");
    expect(text).not.toContain("Aktivno");
    expect(text).not.toContain("Tuđi lokal");

    // tek posluženo se vidi odmah poslije ponovnog otvaranja stranice
    const fresh = await admin.from("orders").insert({ venue_id: vidA, device_token: token, table_name: "Tek posluženo", status: "served", served_at: new Date().toISOString() });
    expect(fresh.error).toBeNull();
    await page.getByRole("link", { name: "Stolovi" }).click();
    await expect(page).toHaveURL(/\/osoblje\/stolovi$/, { timeout: 30_000 });
    await expect(page.getByTestId("tables-grid")).toBeVisible({ timeout: 30_000 });
    await page.getByRole("link", { name: "Istorija" }).click();
    await expect(cards.first().getByTestId("history-table")).toHaveText("Tek posluženo", { timeout: 15_000 });
  } finally {
    await ctx.close();
    expect.soft(await collectCleanup(async (step) => {
      await step(admin.from("orders").delete().eq("device_token", token));
      await fx.cleanup();
    }), "čišćenje test podataka").toEqual([]);
  }
});
