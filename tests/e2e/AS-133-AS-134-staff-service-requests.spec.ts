import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, suffix } from "../helpers/guest-e2e";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F058: poziv konobara i plaćanje se pojavljuju kod oba zaposlena sa nazivom stola i vrstom (AS-133); Riješeno nestaje kod oba (AS-134). */
test("test_AS_133_AS_134_requests_appear_marked_and_resolve_for_both_panels", async ({ browser }, info) => {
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
    const t = await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 5" }).select("id").single();
    expect(t.error).toBeNull();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();
    await login(pageA, emailA);
    await login(pageB, emailB);
    for (const p of [pageA, pageB]) await expect(p).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await expect(pageA.getByTestId("staff-empty")).toBeVisible({ timeout: 30_000 });
    // F167: čekamo stvarno stanje veze (data-realtime) umjesto fiksne pauze; kratko poravnanje za postgres_changes poslije SUBSCRIBED
    await expect(pageB.locator('[data-realtime="connected"]')).toBeAttached({ timeout: 30_000 });
    await pageB.waitForTimeout(750);

    const ins = await admin.from("service_requests").insert({ venue_id: vid, table_id: t.data!.id, device_token: "dev-f058-e2e-aaaa", kind: "pay_card" }).select("id").single();
    expect(ins.error).toBeNull();
    const id = ins.data!.id as string;
    for (const p of [pageA, pageB]) {
      const card = p.locator(`[data-request-id="${id}"]`);
      await expect(card).toHaveCount(1, { timeout: 5_000 });
      await expect(card.getByTestId("request-table")).toHaveText("Sto 5");
      await expect(card.getByTestId("request-kind")).toHaveText("Plaćanje karticom");
    }
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await pageB.screenshot({ path: "missions/20261212-224210/handoffs/evidence/F058-service-request.png" });

    await pageA.locator(`[data-request-id="${id}"]`).getByTestId("request-resolve").click();
    await expect(pageA.locator(`[data-request-id="${id}"]`)).toHaveCount(0, { timeout: 5_000 });
    await expect(pageB.locator(`[data-request-id="${id}"]`)).toHaveCount(0, { timeout: 5_000 });
    const r = await admin.from("service_requests").select("resolved_at, resolved_by, resolved_by_name").eq("id", id).single();
    expect(r.data!.resolved_at).not.toBeNull();
    expect(r.data!.resolved_by_name).toMatch(/^sa/);
  } finally {
    await ctxA.close();
    await ctxB.close();
    expect.soft(await collectCleanup(async (step) => {
      await step(admin.from("service_requests").delete().eq("device_token", "dev-f058-e2e-aaaa"));
      await fx.cleanup();
    }), "čišćenje test podataka").toEqual([]);
  }
});
