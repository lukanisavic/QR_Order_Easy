// @vitest-environment node
// F047: živi test get_device_orders (anon) — samo porudžbine svog uređaja; direktno čitanje tabela zabranjeno.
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
const DEV_A = "dev-f047-aaaaaaaa";
const DEV_B = "dev-f047-bbbbbbbb";

describe.skipIf(!have)("F047 get_device_orders (živa baza, anon)", () => {
  let admin: Client;
  let anon: Client;
  let vid = "", otherVid = "", tokA = "", tokB = "", tokOther = "", prod = "";
  const sfx = uniqueSuffix();
  const submit = (token: string, dev: string, note?: string) =>
    anon.rpc("submit_order", { p_table_token: token, p_device_token: dev, p_items: [{ product_id: prod, quantity: 1 }], p_note: note ?? null });
  const mine = (token: string, dev: string) => anon.rpc("get_device_orders", { p_table_token: token, p_device_token: dev });

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    anon = createClient(url!, anonKey!, opts);
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    vid = (await admin.from("venues").insert({ name: `test-f047 ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    otherVid = (await admin.from("venues").insert({ name: `test-f047b ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    const ocat = (await admin.from("categories").insert({ venue_id: otherVid, name: "X" }).select("id").single().throwOnError()).data!.id;
    prod = (await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 }).select("id").single().throwOnError()).data!.id;
    await admin.from("products").insert({ venue_id: otherVid, category_id: ocat, name: "Tuđe", price: 2 }).throwOnError();
    tokA = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single().throwOnError()).data!.token;
    tokB = (await admin.from("tables").insert({ venue_id: vid, number: 2, name: "Sto 2" }).select("token").single().throwOnError()).data!.token;
    tokOther = (await admin.from("tables").insert({ venue_id: otherVid, number: 1, name: "Sto D" }).select("token").single().throwOnError()).data!.token;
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

  it("test_AS_110_second_order_same_table_gets_number_2_when_sent_by_guest", async () => {
    const r1 = await submit(tokA, DEV_A, "prva");
    const r2 = await submit(tokA, DEV_A, "druga");
    expect(r1.data).toMatchObject({ ok: true, daily_number: 1 });
    expect(r2.data).toMatchObject({ ok: true, daily_number: 2 });
  });

  it("test_AS_113_device_sees_only_own_orders_with_items", async () => {
    await submit(tokB, DEV_B, "tuđa");
    const a = await mine(tokA, DEV_A);
    expect(a.error).toBeNull();
    const list = a.data as { daily_number: number; note: string; items: { name: string; quantity: number }[] }[];
    expect(list.map((o) => o.note)).toEqual(["druga", "prva"]);
    expect(list[0].items[0]).toMatchObject({ name: "Espresso", quantity: 1 });
    // uređaj B (drugi gost, drugi sto istog lokala) ne vidi porudžbine uređaja A
    const b = (await mine(tokB, DEV_B)).data as { note: string }[];
    expect(b.map((o) => o.note)).toEqual(["tuđa"]);
    // isti lokal, drugi sto: uređaj A i dalje vidi svoje (lokalna istorija po lokalu)
    expect(((await mine(tokB, DEV_A)).data as unknown[]).length).toBe(2);
  });

  it("test_AS_113_unknown_device_or_token_or_other_venue_gets_nothing", async () => {
    expect((await mine(tokA, "dev-f047-nepoznat")).data).toEqual([]);
    expect((await mine("x".repeat(40), DEV_A)).data).toEqual([]);
    expect((await mine(tokA, "kratko")).data).toEqual([]);
    expect((await mine(tokOther, DEV_A)).data).toEqual([]); // drugi lokal nije pogođen
  });

  it("test_AS_113_orders_older_than_4_hours_not_shown", async () => {
    const old = (await submit(tokA, DEV_A, "stara")).data as { id: string };
    await admin.from("orders").update({ created_at: new Date(Date.now() - 5 * 3600_000).toISOString() }).eq("id", old.id);
    const notes = ((await mine(tokA, DEV_A)).data as { note: string }[]).map((o) => o.note);
    expect(notes).not.toContain("stara");
  });

  it("test_AS_060_anon_cannot_read_orders_or_items_directly", async () => {
    const o = await anon.from("orders").select("id");
    // zabranjeno (42501) ili prazno — nikad podaci
    if (o.error) expect(o.error.code).toBe("42501");
    expect(o.data ?? []).toEqual([]);
    const i = await anon.from("order_items").select("id");
    expect(i.data ?? []).toEqual([]);
    const byDevice = await anon.from("orders").select("id").eq("device_token", DEV_A);
    expect(byDevice.data ?? []).toEqual([]);
  });
});
