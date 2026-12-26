// @vitest-environment node
// F046: živi test RPC submit_order kao anon (bez service ključa za poziv).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { loudCleanup } from "../helpers/loud-cleanup";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const opts = liveOpts;
const DEV = "dev-f046-12345678";

describe.skipIf(!have)("F046 submit_order (živa baza, anon)", () => {
  let admin: Client;
  let anon: Client;
  let vid = "", otherVid = "", tok = "", tokInactive = "", tokOtherVenue = "", tableId = "";
  let espresso = "", sok = "", hidden = "", foreign = "";
  const sfx = uniqueSuffix();
  const submit = (token: string, items: unknown, note?: string) =>
    anon.rpc("submit_order", { p_table_token: token, p_device_token: DEV, p_items: items, p_note: note ?? null });

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    anon = createClient(url!, anonKey!, opts);
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    vid = (await admin.from("venues").insert({ name: `test-f046 ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    otherVid = (await admin.from("venues").insert({ name: `test-f046b ${sfx}`, status: "disabled" }).select("id").single().throwOnError()).data!.id;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    const ocat = (await admin.from("categories").insert({ venue_id: otherVid, name: "X" }).select("id").single().throwOnError()).data!.id;
    const mk = async (name: string, price: number, extra = {}) =>
      (await admin.from("products").insert({ venue_id: vid, category_id: cat, name, price, ...extra }).select("id").single().throwOnError()).data!.id as string;
    espresso = await mk("Espresso", 1.5);
    sok = await mk("Sok", 3.5, { is_unavailable: true });
    hidden = await mk("Skriveno", 2, { is_hidden: true });
    foreign = (await admin.from("products").insert({ venue_id: otherVid, category_id: ocat, name: "Tuđe", price: 9 }).select("id").single().throwOnError()).data!.id;
    const t1 = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id,token").single().throwOnError()).data!;
    tok = t1.token; tableId = t1.id;
    tokInactive = (await admin.from("tables").insert({ venue_id: vid, number: 2, name: "Sto 2", is_active: false }).select("token").single().throwOnError()).data!.token;
    tokOtherVenue = (await admin.from("tables").insert({ venue_id: otherVid, number: 1, name: "Sto D" }).select("token").single().throwOnError()).data!.token;
  });
  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of [vid, otherVid]) {
        if (!v) continue;
        await step(admin.from("orders").delete().eq("venue_id", v));
        await step(admin.from("products").delete().eq("venue_id", v));
        await step(admin.from("tables").delete().eq("venue_id", v));
        await step(admin.from("categories").delete().eq("venue_id", v));
        await step(admin.from("venues").delete().eq("id", v));
      }
    });
  });

  it("test_AS_108_empty_cart_rejected_and_nothing_written", async () => {
    const before = (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count;
    expect((await submit(tok, [])).data).toMatchObject({ ok: false, error: "empty_cart" });
    expect((await submit(tok, null)).data).toMatchObject({ ok: false, error: "invalid_items" });
    const after = (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count;
    expect(after).toBe(before);
  });

  it("test_AS_120_unavailable_product_rejected_with_name_and_nothing_written", async () => {
    const before = (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count;
    const r = await submit(tok, [{ product_id: espresso, quantity: 1 }, { product_id: sok, quantity: 1 }]);
    expect(r.data).toMatchObject({ ok: false, error: "product_unavailable", product_name: "Sok" });
    expect((await submit(tok, [{ product_id: hidden, quantity: 1 }])).data).toMatchObject({ ok: false, error: "product_unavailable", product_name: "Skriveno" });
    expect((await submit(tok, [{ product_id: foreign, quantity: 1 }])).data).toMatchObject({ ok: false, error: "product_unavailable" });
    const after = (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count;
    expect(after).toBe(before);
  });

  it("test_AS_092_inactive_table_and_disabled_venue_rejected", async () => {
    expect((await submit(tokInactive, [{ product_id: espresso, quantity: 1 }])).data).toMatchObject({ ok: false, error: "table_inactive" });
    expect((await submit(tokOtherVenue, [{ product_id: foreign, quantity: 1 }])).data).toMatchObject({ ok: false, error: "venue_disabled" });
    expect((await submit("x".repeat(30), [{ product_id: espresso, quantity: 1 }])).data).toMatchObject({ ok: false, error: "table_not_found" });
  });

  it("test_AS_108_limits_quantity_note_items", async () => {
    const it1 = (o: object) => [{ product_id: espresso, quantity: 1, ...o }];
    expect((await submit(tok, it1({ quantity: 21 }))).data).toMatchObject({ error: "invalid_quantity" });
    expect((await submit(tok, it1({ quantity: 0 }))).data).toMatchObject({ error: "invalid_quantity" });
    expect((await submit(tok, it1({ quantity: 1.5 }))).data).toMatchObject({ error: "invalid_quantity" });
    expect((await submit(tok, it1({ note: "a".repeat(201) }))).data).toMatchObject({ error: "note_too_long" });
    expect((await submit(tok, it1({}), "a".repeat(201))).data).toMatchObject({ error: "note_too_long" });
    expect((await submit(tok, [{ product_id: "nije-uuid", quantity: 1 }])).data).toMatchObject({ error: "invalid_items" });
    expect((await submit(tok, Array(51).fill({ product_id: espresso, quantity: 1 }))).data).toMatchObject({ error: "too_many_items" });
  });

  it("test_AS_121_AS_077_AS_078_server_prices_snapshot_survive_price_change_and_delete", async () => {
    // Pokušaj podmetanja cijene/naziva sa uređaja: ignoriše se
    const r = await submit(
      tok,
      [{ product_id: espresso, quantity: 2, note: "bez šećera", price: 0.01, name: "Hack", price_snapshot: 0.01 }],
      "opšta",
    );
    expect(r.error).toBeNull();
    expect(r.data.ok).toBe(true);
    const orderId = r.data.id as string;
    expect(r.data.daily_number).toBeGreaterThanOrEqual(1);

    const order = (await admin.from("orders").select("table_id,table_name,note,status,device_token,venue_id").eq("id", orderId).single()).data!;
    expect(order).toMatchObject({ table_id: tableId, table_name: "Sto 1", note: "opšta", status: "pending", device_token: DEV, venue_id: vid });
    const items = async () => (await admin.from("order_items").select("name_snapshot,price_snapshot,quantity,note,product_id").eq("order_id", orderId)).data!;
    let rows = await items();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name_snapshot: "Espresso", quantity: 2, note: "bez šećera" });
    expect(Number(rows[0].price_snapshot)).toBe(1.5);

    // AS-077: promjena cijene (i naziva) ne mijenja stavku
    await admin.from("products").update({ price: 9.99, name: "Espresso novi" }).eq("id", espresso);
    rows = await items();
    expect(Number(rows[0].price_snapshot)).toBe(1.5);
    expect(rows[0].name_snapshot).toBe("Espresso");

    // AS-078: brisanje proizvoda ne mijenja naziv/cijenu stavke
    const del = await admin.from("products").delete().eq("id", espresso);
    expect(del.error).toBeNull();
    rows = await items();
    expect(rows).toHaveLength(1);
    expect(rows[0].name_snapshot).toBe("Espresso");
    expect(Number(rows[0].price_snapshot)).toBe(1.5);
    expect(rows[0].product_id).toBeNull();

    // Brisanje stola ne mijenja ime stola na porudžbini (F100) — samo provjera snapshot-a
    const still = (await admin.from("orders").select("table_name").eq("id", orderId).single()).data!;
    expect(still.table_name).toBe("Sto 1");
  });

  it("test_AS_121_side_effects_other_venue_untouched", async () => {
    const c = (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", otherVid)).count;
    expect(c).toBe(0);
    // anon ne smije direktno upisivati/čitati porudžbine
    const direct = await anon.from("orders").insert({ venue_id: vid, table_id: tableId, device_token: DEV });
    expect(direct.error).not.toBeNull();
    const read = await anon.from("orders").select("id").eq("venue_id", vid);
    expect(read.data ?? []).toHaveLength(0);
  });
});
