import { expect, test, type WebSocketRoute } from "@playwright/test";
import { adminClient, Fixture, login, suffix, tableToken } from "../helpers/guest-e2e";

/**
 * F205: server zatvori Realtime kanal dok je panel otvoren (ubačen `phx_close` u pravu vezu); panel se sam
 * ponovo pretplati i nova porudžbina opet stiže za < 2 s, bez osvježavanja (30 s rezervno učitavanje je presporo).
 */
test("test_AS_122_order_appears_live_after_the_server_closes_the_channel", async ({ page }, info) => {
  test.setTimeout(180_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const joins: { ws: WebSocketRoute; joinRef: string; topic: string }[] = [];
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((m) => {
      if (typeof m === "string") {
        const [joinRef, , topic, event] = JSON.parse(m) as [string, string, string, string];
        if (event === "phx_join" && topic.startsWith("realtime:staff-orders-")) joins.push({ ws, joinRef, topic });
      }
      server.send(m);
    });
  });
  try {
    const vid = await fx.venue("F205");
    await tableToken(admin, vid, 4);
    const table = await admin.from("tables").select("id").eq("venue_id", vid).single();
    const staffEmail = await fx.user("rs", "staff", vid);

    await login(page, staffEmail);
    await expect(page).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await expect(page.locator('[data-realtime="connected"]')).toBeAttached({ timeout: 30_000 });
    const navigations = await page.evaluate(() => performance.getEntriesByType("navigation").length);

    const first = joins.at(-1)!;
    first.ws.send(JSON.stringify([first.joinRef, first.joinRef, first.topic, "phx_close", {}]));
    await expect(page.locator('[data-realtime="disconnected"]')).toBeAttached({ timeout: 5_000 });
    await expect(page.locator('[data-realtime="connected"]')).toBeAttached({ timeout: 30_000 });
    expect(joins.at(-1)!.topic).not.toBe(first.topic);

    const order = await admin.from("orders").insert({ venue_id: vid, table_id: table.data!.id, device_token: "dev-f205-e2e-aaaa" });
    expect(order.error).toBeNull();
    await expect(page.getByTestId("order-card")).toHaveCount(1, { timeout: 2_000 });
    expect(await page.evaluate(() => performance.getEntriesByType("navigation").length)).toBe(navigations);
  } finally {
    await fx.cleanup();
  }
});
