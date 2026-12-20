import { mkdir } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";
import { adminClient, Fixture, login, PASSWORD, suffix } from "../helpers/guest-e2e";

/**
 * F062: vlasnik iz svog panela (/panel/porudzbine) dolazi do sva četiri ekrana (AS-138) i vidi ko je prihvatio
 * i ko je poslužio porudžbinu (AS-139); zaposleni je sa tih stranica vraćen na svoj panel.
 */
test("test_AS_138_AS_139_owner_sees_four_screens_and_who_accepted_and_served", async ({ browser }, info) => {
  test.setTimeout(180_000);
  test.skip(!process.env.SUPABASE_SECRET_KEY && !process.env.CI, "Nema SUPABASE_SECRET_KEY");
  const admin = adminClient();
  const fx = new Fixture(admin, suffix(info));
  const token = "dev-f062-e2e-aaaa";
  const ctx = await browser.newContext();
  const staffCtx = await browser.newContext();
  try {
    const vid = await fx.venue("A");
    const ownerEmail = await fx.user("ow", "owner", vid);
    const anaEmail = await fx.user("ana", "staff", vid);
    const borEmail = await fx.user("bor", "staff", vid);
    await admin.from("profiles").update({ display_name: "Ana Anić" }).eq("venue_id", vid).like("username", "%ana%");
    await admin.from("profiles").update({ display_name: "Boris Borić" }).eq("venue_id", vid).like("username", "%bor%");
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića", position: 1 }).select("id").single()).data!.id as string;
    await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Sok", price: 2 });
    await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" });
    const o1 = (await admin.from("orders").insert({ venue_id: vid, device_token: token, table_name: "Sto 1" }).select("id").single()).data!.id as string;
    const o2 = (await admin.from("orders").insert({ venue_id: vid, device_token: token, table_name: "Sto 2" }).select("id").single()).data!.id as string;
    const as = async (email: string) => {
      const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
      expect((await c.auth.signInWithPassword({ email, password: PASSWORD })).error).toBeNull();
      return c;
    };
    const ana = await as(anaEmail);
    const bor = await as(borEmail);
    expect((await ana.rpc("set_order_status", { p_order_id: o1, p_new_status: "accepted" })).data).toMatchObject({ ok: true });
    expect((await ana.rpc("set_order_status", { p_order_id: o2, p_new_status: "accepted" })).data).toMatchObject({ ok: true });
    for (const s of ["preparing", "ready", "served"]) expect((await bor.rpc("set_order_status", { p_order_id: o1, p_new_status: s })).data).toMatchObject({ ok: true });

    const page = await ctx.newPage();
    await login(page, ownerEmail);
    await expect(page).toHaveURL(/\/panel$/, { timeout: 30_000 });
    await page.goto("/panel/porudzbine");
    const nav = page.getByTestId("staff-nav");
    await expect(nav).toBeVisible({ timeout: 30_000 });
    // aktivne: samo druga, sa imenom ko je prihvatio
    const card = page.getByTestId("order-card");
    await expect(card).toHaveCount(1, { timeout: 30_000 });
    await expect(card.getByTestId("order-accepted-by")).toHaveText("Prihvatio: Ana Anić");
    await mkdir("missions/20261212-224210/handoffs/evidence", { recursive: true });
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F062-owner-active-${info.project.name}.png` });
    // bočna navigacija vlasnika ostaje (na telefonu je iza dugmeta „Meni“)
    await expect(page.getByTestId("panel-sidebar")).toBeAttached();

    await nav.getByRole("link", { name: "Stolovi" }).click();
    await expect(page).toHaveURL(/\/panel\/porudzbine\/stolovi$/, { timeout: 30_000 });
    await expect(page.getByTestId("tables-grid")).toBeVisible({ timeout: 30_000 });

    await nav.getByRole("link", { name: "Istorija" }).click();
    await expect(page).toHaveURL(/\/panel\/porudzbine\/istorija$/, { timeout: 30_000 });
    const hc = page.getByTestId("history-card");
    await expect(hc).toHaveCount(1, { timeout: 30_000 });
    await expect(hc.getByTestId("history-accepted-by")).toHaveText("Prihvatio: Ana Anić");
    await expect(hc.getByTestId("history-served-by")).toHaveText("Poslužio: Boris Borić");
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F062-owner-history-${info.project.name}.png` });

    await nav.getByRole("link", { name: "Proizvodi" }).click();
    await expect(page).toHaveURL(/\/panel\/porudzbine\/proizvodi$/, { timeout: 30_000 });
    await expect(page.getByTestId("staff-product")).toHaveCount(1, { timeout: 30_000 });
    // i dalje je u svom panelu
    await expect(page.getByTestId("panel-sidebar")).toBeAttached();

    // 375 px: istorija sa imenima ne izlazi iz ekrana
    await nav.getByRole("link", { name: "Istorija" }).click();
    await page.setViewportSize({ width: 375, height: 800 });
    await expect(hc.getByTestId("history-served-by")).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `missions/20261212-224210/handoffs/evidence/F062-owner-history-375-${info.project.name}.png` });

    // zaposleni ne smije na stranice vlasnika
    const sp = await staffCtx.newPage();
    await login(sp, anaEmail);
    await expect(sp).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    for (const path of ["/panel/porudzbine", "/panel/porudzbine/stolovi", "/panel/porudzbine/istorija", "/panel/porudzbine/proizvodi"]) {
      await sp.goto(path);
      await expect(sp).toHaveURL(/\/osoblje$/, { timeout: 30_000 });
    }
    // nuspojava: niko nije mijenjao porudžbine
    const rows = (await admin.from("orders").select("id,status").eq("venue_id", vid)).data!;
    expect(rows.find((r) => r.id === o1)!.status).toBe("served");
    expect(rows.find((r) => r.id === o2)!.status).toBe("accepted");
  } finally {
    await ctx.close();
    await staffCtx.close();
    await fx.cleanup();
  }
});
