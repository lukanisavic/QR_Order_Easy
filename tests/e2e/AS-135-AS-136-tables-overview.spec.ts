import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, suffix } from "../helpers/guest-e2e";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F059: pregled stolova (AS-135) i automatsko oslobađanje (AS-136) kroz pravi panel osoblja i Realtime. */
test("test_AS_135_AS_136_tables_overview_marks_busy_and_frees_automatically", async ({ browser }, info) => {
  test.setTimeout(150_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const ctx = await browser.newContext();
  try {
    const vid = await fx.venue("A");
    const email = await fx.user("sa", "staff", vid);
    const t1 = await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id").single();
    const t2 = await admin.from("tables").insert({ venue_id: vid, number: 2, name: "Sto 2" }).select("id").single();
    expect(t1.error).toBeNull();
    expect(t2.error).toBeNull();
    const page = await ctx.newPage();
    await login(page, email);
    await expect(page).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await page.getByRole("link", { name: "Stolovi" }).click();
    await expect(page).toHaveURL(/\/osoblje\/stolovi$/);
    const tile = (id: string) => page.locator(`[data-table-id="${id}"]`);
    await expect(tile(t1.data!.id)).toHaveAttribute("data-state", "free", { timeout: 30_000 });
    await expect(tile(t2.data!.id)).toHaveAttribute("data-state", "free");
    // F167: čekamo stvarno stanje veze (data-realtime) umjesto fiksne pauze; kratko poravnanje za postgres_changes poslije SUBSCRIBED
    await expect(page.locator('[data-realtime="connected"]')).toBeAttached({ timeout: 30_000 });
    await page.waitForTimeout(750);

    const o = await admin.from("orders").insert({ venue_id: vid, table_id: t1.data!.id, device_token: "dev-f059-e2e-aaaa" }).select("id").single();
    expect(o.error).toBeNull();
    const r = await admin.from("service_requests").insert({ venue_id: vid, table_id: t1.data!.id, device_token: "dev-f059-e2e-aaaa", kind: "waiter" }).select("id").single();
    expect(r.error).toBeNull();
    await expect(tile(t1.data!.id)).toHaveAttribute("data-state", "busy", { timeout: 10_000 });
    await expect(tile(t1.data!.id).getByTestId("table-orders")).toContainText("1 porudžbina");
    await expect(tile(t1.data!.id).getByTestId("table-request")).toHaveText("Poziv konobara");
    await expect(tile(t2.data!.id)).toHaveAttribute("data-state", "free");
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: "missions/20261212-224210/handoffs/evidence/F059-tables-busy.png" });

    // posluženo + riješen poziv → sto se sam oslobađa
    await admin.from("orders").update({ status: "accepted" }).eq("id", o.data!.id);
    await admin.from("orders").update({ status: "preparing" }).eq("id", o.data!.id);
    await admin.from("orders").update({ status: "ready" }).eq("id", o.data!.id);
    const s = await admin.from("orders").update({ status: "served" }).eq("id", o.data!.id);
    expect(s.error).toBeNull();
    await expect(tile(t1.data!.id).getByTestId("table-orders")).toHaveCount(0, { timeout: 10_000 });
    await expect(tile(t1.data!.id)).toHaveAttribute("data-state", "busy"); // poziv još otvoren
    const u = await admin.from("service_requests").update({ resolved_at: new Date().toISOString() }).eq("id", r.data!.id);
    expect(u.error).toBeNull();
    await expect(tile(t1.data!.id)).toHaveAttribute("data-state", "free", { timeout: 10_000 });
    await page.screenshot({ path: "missions/20261212-224210/handoffs/evidence/F059-tables-free.png" });
  } finally {
    await ctx.close();
    expect.soft(await collectCleanup(async (step) => {
      await step(admin.from("service_requests").delete().eq("device_token", "dev-f059-e2e-aaaa"));
      await step(admin.from("orders").delete().eq("device_token", "dev-f059-e2e-aaaa"));
      await fx.cleanup();
    }), "čišćenje test podataka").toEqual([]);
  }
});
