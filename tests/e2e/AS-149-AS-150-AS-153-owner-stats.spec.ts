import { mkdir } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, PASSWORD, suffix } from "../helpers/guest-e2e";

/** F069: vlasnik na /panel/statistika vidi brojeve (danas/sedmica/mjesec) i najprodavanije; odbijena porudžbina se ne računa ni u broj ni u proizvode (F169). */
test("test_AS_149_AS_150_owner_sees_counts_and_best_sellers", async ({ browser }, info) => {
  test.setTimeout(180_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const ctx = await browser.newContext();
  try {
    const vid = await fx.venue("A");
    const ownerEmail = await fx.user("ow", "owner", vid);
    const mk = async (tableName: string, item: string, qty: number) => {
      const o = (await admin.from("orders").insert({ venue_id: vid, device_token: "dev-f069-e2e-aaaa", table_name: tableName }).select("id").single()).data!.id as string;
      expect((await admin.from("order_items").insert({ order_id: o, name_snapshot: item, price_snapshot: 2, quantity: qty })).error).toBeNull();
      return o;
    };
    const owner = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    expect((await owner.auth.signInWithPassword({ email: ownerEmail, password: PASSWORD })).error).toBeNull();
    const served = await mk("Sto 1", "Sok E2E", 3);
    for (const s of ["accepted", "preparing", "ready", "served"]) expect((await owner.rpc("set_order_status", { p_order_id: served, p_new_status: s })).data).toMatchObject({ ok: true });
    const rej = await mk("Sto 2", "Odbijeno E2E", 4);
    expect((await owner.rpc("set_order_status", { p_order_id: rej, p_new_status: "rejected", p_reason: "nema" })).data).toMatchObject({ ok: true });

    const page = await ctx.newPage();
    await login(page, ownerEmail);
    await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
    await page.goto("/panel/statistika");
    await expect(page.getByTestId("stats-section")).toBeVisible({ timeout: 30_000 });
    for (const k of ["today", "week", "month"]) await expect(page.getByTestId(`stats-count-${k}`).locator("dd")).toHaveText("1"); // tačno 1: odbijena porudžbina se ne broji (F177)
    const list = page.getByTestId("stats-best-list");
    await expect(list).toContainText("Sok E2E");
    await expect(list).not.toContainText("Odbijeno E2E");
    await page.getByTestId("stats-chart-month").click();
    await expect(page).toHaveURL(/chart=month/);
    await expect(page.getByTestId("stats-bar").last()).toHaveAttribute("data-orders", "1");
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F069-owner-stats-${info.project.name}.png`, fullPage: true });
  } finally {
    await ctx.close();
    await fx.cleanup();
  }
});

/** F227: izabrani period i vrsta grafika moraju promijeniti ono što stranica prikazuje, ne samo adresu. */
test("test_AS_150_AS_153_chosen_period_and_monthly_chart_change_what_the_page_shows", async ({ page }, info) => {
  test.setTimeout(180_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  try {
    const vid = await fx.venue("A");
    const email = await fx.user("old", "owner", vid);
    // Stare porudžbine se brišu poslije 7 dana, pa stara prodaja postoji samo u dnevnim zbirovima: upisuje se u njih.
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Podgorica" }).format(new Date());
    const [y, m] = today.split("-").map(Number);
    const monthsAgo = (n: number, day: string) => `${new Date(Date.UTC(y, m - 1 - n, 1)).toISOString().slice(0, 8)}${day}`;
    expect((await admin.from("daily_product_stats").insert([
      { venue_id: vid, day: today, product_name: "Danas E2E", quantity: 3 },
      { venue_id: vid, day: monthsAgo(1, "15"), product_name: "Prosli mjesec E2E", quantity: 7 },
    ])).error).toBeNull();
    // 6 mjeseci unazad: van 12 sedmica sedmičnog grafika, unutar 12 mjeseci mjesečnog.
    expect((await admin.from("daily_venue_stats").insert([
      { venue_id: vid, day: today, orders_count: 2 },
      { venue_id: vid, day: monthsAgo(6, "15"), orders_count: 5 },
    ])).error).toBeNull();

    await login(page, email);
    await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
    await page.goto("/panel/statistika");
    const list = page.getByTestId("stats-best-list");
    const bars = page.getByTestId("stats-bar");
    const oldBar = page.locator(`[data-testid="stats-bar"][data-start="${monthsAgo(6, "01")}"]`);
    await expect(list).toContainText("Danas E2E", { timeout: 30_000 });
    await expect(list).not.toContainText("Prosli mjesec E2E");
    await expect(bars).toHaveCount(12);
    await expect(oldBar).toHaveCount(0);
    await expect(page.locator('[data-testid="stats-bar"][data-orders="5"]')).toHaveCount(0);

    await page.getByTestId("stats-period-prev_month").click();
    await expect(list).toContainText("Prosli mjesec E2E", { timeout: 30_000 });
    await expect(list).not.toContainText("Danas E2E");

    await page.getByTestId("stats-chart-month").click();
    await expect(oldBar).toHaveAttribute("data-orders", "5", { timeout: 30_000 });
    await expect(bars).toHaveCount(12);
    await expect(list).toContainText("Prosli mjesec E2E"); // izbor perioda ostaje uz drugi grafik
    await expect(list).not.toContainText("Danas E2E");
  } finally {
    await fx.cleanup();
  }
});
