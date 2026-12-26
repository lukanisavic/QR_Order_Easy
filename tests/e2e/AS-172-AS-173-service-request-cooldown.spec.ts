import { mkdir } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { openWaiter } from "../helpers/open-category";
import { collectCleanup } from "../helpers/loud-cleanup";

/** F093: ponovni poziv konobara / zahtjev za plaćanje tek nakon 1 minute (AS-172, AS-173). */
test("test_AS_172_AS_173_service_request_cooldown_flow", async ({ page }, info) => {
  test.setTimeout(240_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const sfx = `${Date.now().toString(36)}${info.project.name.length}`;
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  let vid: string | undefined;
  try {
    vid = (await admin.from("venues").insert({ name: `test-e2e-f93 Lokal ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single()).data!.id as string;
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single()).data!;
    const count = async (kind: string) => ((await admin.from("service_requests").select("id").eq("venue_id", vid!).eq("kind", kind)).data ?? []).length;

    // F161: broji se tek kad server odgovori na akciju (inače brojanje može proći prije nego što upis uopšte stigne)
    const serverAnswer = () => page.waitForResponse((r) => r.request().method() === "POST" && "next-action" in r.request().headers(), { timeout: 30_000 });
    const clickAndWait = async (testId: string) => {
      const answered = serverAnswer();
      await page.getByTestId(testId).click();
      await answered;
    };

    await page.goto(`/m/${t.token}`);
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });

    // AS-172: poziv konobara -> dugme pokazuje „pozvan“ s odbrojavanjem i onemogućeno je
    await openWaiter(page);
    await clickAndWait("call-waiter");
    await expect(page.getByTestId("call-waiter")).toBeDisabled({ timeout: 30_000 });
    await expect(page.getByTestId("call-waiter")).toContainText("Konobar je pozvan ✓");
    await expect(page.getByTestId("call-waiter")).toContainText(/\(\d:\d\d\)/);
    expect(await count("waiter")).toBe(1);

    // osvježavanje ne otključava dugme
    await page.reload();
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await openWaiter(page);
    await expect(page.getByTestId("call-waiter")).toBeDisabled();

    // zaobilaženje klijenta (brisanje lokalnog stanja): server svejedno odbija
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("qr-svc-cd:")).forEach((k) => localStorage.removeItem(k)));
    await page.reload();
    await openWaiter(page);
    await expect(page.getByTestId("call-waiter")).toBeEnabled({ timeout: 30_000 });
    await clickAndWait("call-waiter");
    await expect(page.getByTestId("call-waiter")).toBeDisabled({ timeout: 30_000 });
    expect(await count("waiter")).toBe(1);

    // AS-173: zahtjev za plaćanje karticom — isto
    await page.getByTestId("want-to-pay").click();
    await clickAndWait("pay-card");
    await expect(page.getByTestId("service-confirmation")).toHaveText("Zahtjev za plaćanje je poslat ✓", { timeout: 30_000 });
    await page.getByTestId("want-to-pay").click();
    await expect(page.getByTestId("pay-card")).toBeDisabled();
    await expect(page.getByTestId("pay-card")).toContainText(/Poslato ✓ \(\d:\d\d\)/);
    // F146/F152: i keš je zaključan (zajednički limit), ali nije označen kao poslat
    await expect(page.getByTestId("pay-cash")).toBeDisabled();
    await expect(page.getByTestId("pay-cash")).toContainText(/Već poslat zahtjev \(\d:\d\d\)/);
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("qr-svc-cd:")).forEach((k) => localStorage.removeItem(k)));
    await page.reload();
    await expect(page.getByTestId("guest-menu")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("want-to-pay").click();
    await clickAndWait("pay-cash");
    // dugmad nestaju čim server odbije (izbor se zatvara) — čekamo poruku, pa ponovo otvorimo izbor
    await expect(page.getByTestId("service-confirmation")).toContainText("već poslat", { timeout: 30_000 });
    await expect(page.getByTestId("service-confirmation")).not.toContainText("poslat ✓");
    await page.getByTestId("want-to-pay").click();
    await expect(page.getByTestId("pay-cash")).toBeDisabled();
    await expect(page.getByTestId("pay-cash")).not.toContainText("Poslato");
    await expect(page.getByTestId("pay-card")).toBeDisabled();
    expect(await count("pay_cash")).toBe(0);
    expect(await count("pay_card")).toBe(1);
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F093-cooldown-${info.project.name}.png` });

    // nakon 1 minute (postarimo redove) i čišćenja lokalnog odbrojavanja — ponovo moguće
    // starimo svaki red u odnosu na njegov sopstveni created_at (sat baze), ne na lokalni sat računara
    const aged = await admin.from("service_requests").select("id, created_at").eq("venue_id", vid);
    expect(aged.error).toBeNull();
    expect((aged.data ?? []).length).toBeGreaterThan(0);
    for (const r of aged.data ?? []) {
      const up = await admin.from("service_requests").update({ created_at: new Date(new Date(r.created_at as string).getTime() - 61_000).toISOString() }).eq("id", r.id as string);
      expect(up.error).toBeNull();
    }
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("qr-svc-cd:")).forEach((k) => localStorage.removeItem(k)));
    await page.reload();
    await openWaiter(page);
    await expect(page.getByTestId("call-waiter")).toBeEnabled({ timeout: 30_000 });
    await clickAndWait("call-waiter");
    await expect(page.getByTestId("call-waiter")).toBeDisabled({ timeout: 30_000 });
    await expect.poll(() => count("waiter"), { timeout: 30_000 }).toBe(2);
    await page.getByTestId("want-to-pay").click();
    await clickAndWait("pay-card");
    await expect.poll(() => count("pay_card"), { timeout: 30_000 }).toBe(2);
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
