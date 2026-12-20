import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, suffix } from "../helpers/guest-e2e";

/** F056: zaposleni prihvata (AS-129) i odbija uz razlog (AS-130) kroz panel. */
test("test_AS_129_AS_130_staff_accepts_and_rejects_with_reason", async ({ browser }, info) => {
  test.setTimeout(120_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const ctx = await browser.newContext();
  try {
    const vid = await fx.venue("A");
    const email = await fx.user("st", "staff", vid);
    const t = await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id").single();
    expect(t.error).toBeNull();
    const mk = async () => {
      const r = await admin.from("orders").insert({ venue_id: vid, table_id: t.data!.id, device_token: "dev-f056-e2e-aaaa" }).select("id").single();
      expect(r.error).toBeNull();
      return r.data!.id as string;
    };
    const first = await mk();
    const second = await mk();
    const page = await ctx.newPage();
    await login(page, email);
    await expect(page).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    await expect(page.getByTestId("order-card")).toHaveCount(2, { timeout: 30_000 });

    // AS-129: prihvatanje
    const card1 = page.locator(`[data-order-id="${first}"]`);
    await card1.getByTestId("order-accept").click();
    await expect(card1.getByTestId("order-status")).toHaveText("Prihvaćeno", { timeout: 15_000 });
    await expect(card1.getByTestId("order-actions")).toHaveCount(0);
    const acc = await admin.from("orders").select("status, accepted_by, accepted_by_name").eq("id", first).single();
    expect(acc.data).toMatchObject({ status: "accepted", accepted_by_name: "st" });
    expect(acc.data!.accepted_by).not.toBeNull();

    // AS-130: odbijanje traži razlog
    const card2 = page.locator(`[data-order-id="${second}"]`);
    await card2.getByTestId("order-reject").click();
    const confirm = page.getByTestId("reject-confirm");
    await expect(confirm).toBeDisabled();
    await page.getByLabel("Razlog odbijanja").fill("Nema više artikla");
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: "missions/20261212-224210/handoffs/evidence/F056-reject-dialog.png" });
    await confirm.click();
    await expect(page.locator(`[data-order-id="${second}"]`)).toHaveCount(0, { timeout: 15_000 });
    const rej = await admin.from("orders").select("status, reject_reason").eq("id", second).single();
    expect(rej.data).toMatchObject({ status: "rejected", reject_reason: "Nema više artikla" });
  } finally {
    await ctx.close();
    await fx.cleanup();
  }
});
