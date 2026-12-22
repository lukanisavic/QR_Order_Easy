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
