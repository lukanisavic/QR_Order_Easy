import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, suffix } from "../helpers/guest-e2e";

/** F057: dva zaposlena u istom lokalu; promjena statusa kod jednog stiže drugom u roku od 2 s (AS-132), samo redom naprijed (AS-131). */
test("test_AS_131_AS_132_status_advance_reaches_other_panel_within_2s", async ({ browser }, info) => {
  test.setTimeout(150_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  try {
    const vid = await fx.venue("A");
    const emailA = await fx.user("sa", "staff", vid);
    const emailB = await fx.user("sb", "staff", vid);
    const t = await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id").single();
    expect(t.error).toBeNull();
    const o = await admin.from("orders").insert({ venue_id: vid, table_id: t.data!.id, device_token: "dev-f057-e2e-aaaa" }).select("id").single();
    expect(o.error).toBeNull();
    const id = o.data!.id as string;
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();
    await login(pageA, emailA);
    await login(pageB, emailB);
    for (const p of [pageA, pageB]) {
      await expect(p).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
      await expect(p.locator(`[data-order-id="${id}"]`)).toHaveCount(1, { timeout: 30_000 });
    }
    const cardA = pageA.locator(`[data-order-id="${id}"]`);
    const cardB = pageB.locator(`[data-order-id="${id}"]`);
    // dajemo Realtime pretplati vremena da se aktivira
    // F167: čekamo stvarno stanje veze (data-realtime) umjesto fiksne pauze; kratko poravnanje za postgres_changes poslije SUBSCRIBED
    await expect(pageB.locator('[data-realtime="connected"]')).toBeAttached({ timeout: 30_000 });
    await pageB.waitForTimeout(750);

    await cardA.getByTestId("order-accept").click();
    await expect(cardA.getByTestId("order-status")).toHaveText("Prihvaćeno", { timeout: 15_000 });
    await expect(cardB.getByTestId("order-status")).toHaveText("Prihvaćeno", { timeout: 15_000 });
    await expect(cardA.getByTestId("order-advance")).toHaveText("Počni pripremu");

    const steps: [string, string][] = [["U pripremi", "Spremno"], ["Spremno", "Posluženo"]];
    for (const [label, nextBtn] of steps) {
      const started = Date.now();
      await cardA.getByTestId("order-advance").click();
      await expect(cardB.getByTestId("order-status")).toHaveText(label, { timeout: 2_000 });
      expect(Date.now() - started).toBeLessThan(2_500);
      await expect(cardB.getByTestId("order-advance")).toHaveText(nextBtn);
    }
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await pageB.screenshot({ path: "missions/20261212-224210/handoffs/evidence/F057-second-panel.png" });

    // posluženje: kartica nestaje kod oba, baza zna ko je poslužio
    await cardB.getByTestId("order-advance").click();
    await expect(pageA.locator(`[data-order-id="${id}"]`)).toHaveCount(0, { timeout: 2_000 });
    await expect(pageB.locator(`[data-order-id="${id}"]`)).toHaveCount(0);
    const r = await admin.from("orders").select("status, served_by, served_by_name").eq("id", id).single();
    expect(r.data).toMatchObject({ status: "served", served_by_name: expect.stringMatching(/^sb/) });
    expect(r.data!.served_by).not.toBeNull();
  } finally {
    await ctxA.close();
    await ctxB.close();
    await fx.cleanup();
  }
});
