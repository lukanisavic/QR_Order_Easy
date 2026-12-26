import { mkdir } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { openWaiter } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F049: gost zove konobara (AS-114) i traži plaćanje karticom/kešom (AS-115) — zahtjevi stižu u bazu. */
test("test_AS_114_AS_115_guest_service_requests_flow", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let vid: string | undefined;
  try {
    vid = (await admin.from("venues").insert({ name: `test-e2e-f49 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single()).data!.id as string;
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single()).data!;
    const kinds = async () => ((await admin.from("service_requests").select("kind").eq("venue_id", vid!)).data ?? []).map((r) => r.kind as string).sort();

    await page.goto(`/m/${t.token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });

    // AS-114
    await openWaiter(page);
    await page.getByTestId("call-waiter").click();
    await expect(page.getByTestId("service-confirmation")).toHaveText("Konobar je pozvan ✓", { timeout: 30_000 });
    expect(await kinds()).toEqual(["waiter"]);

    // AS-115: izbor kartica / keš
    await page.getByTestId("want-to-pay").click();
    await expect(page.getByTestId("pay-card")).toBeVisible();
    await expect(page.getByTestId("pay-cash")).toBeVisible();
    await page.getByTestId("pay-card").click();
    await expect(page.getByTestId("service-confirmation")).toHaveText("Zahtjev za plaćanje je poslat ✓", { timeout: 30_000 });
    // F146: nakon plaćanja karticom i keš je zaključan (dijele limit); starimo zahtjev i brišemo lokalni odbrojač
    // starimo svaki red u odnosu na njegov sopstveni created_at (sat baze), ne na lokalni sat računara
    const aged = await admin.from("service_requests").select("id, created_at").eq("venue_id", vid!);
    expect(aged.error).toBeNull();
    expect((aged.data ?? []).length).toBeGreaterThan(0);
    for (const r of aged.data ?? []) {
      const up = await admin.from("service_requests").update({ created_at: new Date(new Date(r.created_at as string).getTime() - 61_000).toISOString() }).eq("id", r.id as string);
      expect(up.error).toBeNull();
    }
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("qr-svc-cd:")).forEach((k) => localStorage.removeItem(k)));
    await page.reload();
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("want-to-pay").click();
    await page.getByTestId("pay-cash").click();
    await expect.poll(kinds, { timeout: 30_000 }).toEqual(["pay_card", "pay_cash", "waiter"]);

    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F049-service-requests-${info.project.name}.png` });
  } finally {
    expect.soft(await collectCleanup(async (step) => {
      if (vid) {
        await step(admin.from("service_requests").delete().eq("venue_id", vid));
        await step(admin.from("tables").delete().eq("venue_id", vid));
        await step(admin.from("venues").delete().eq("id", vid));
      }
    }), "čišćenje test podataka").toEqual([]);
  }
});
