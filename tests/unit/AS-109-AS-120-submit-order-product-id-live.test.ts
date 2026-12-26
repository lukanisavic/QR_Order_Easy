// @vitest-environment node
// F148: živi RPC submit_order vraća product_id (i za obrisan proizvod).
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

describe.skipIf(!have)("F148 submit_order product_id (živa baza)", () => {
  let admin: Client, anon: Client;
  let vid = "", tok = "", keep = "", gone = "", unavail = "";
  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    anon = createClient(url!, anonKey!, opts);
    const sfx = uniqueSuffix();
    vid = (await admin.from("venues").insert({ name: `test-f148 ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single().throwOnError()).data!.id;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    const mk = async (name: string, extra = {}) =>
      (await admin.from("products").insert({ venue_id: vid, category_id: cat, name, price: 2, ...extra }).select("id").single().throwOnError()).data!.id as string;
    keep = await mk("Ostaje");
    gone = await mk("Nestaje");
    unavail = await mk("Nedostupno", { is_unavailable: true });
    tok = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single().throwOnError()).data!.token;
  });
  afterAll(async () => {
    if (!vid) return;
    await loudCleanup(async (step) => {
      await step(admin.from("orders").delete().eq("venue_id", vid));
      await step(admin.from("products").delete().eq("venue_id", vid));
      await step(admin.from("tables").delete().eq("venue_id", vid));
      await step(admin.from("categories").delete().eq("venue_id", vid));
      await step(admin.from("venues").delete().eq("id", vid));
    });
  });
  const submit = (items: unknown) =>
    anon.rpc("submit_order", { p_table_token: tok, p_device_token: "dev-f148-12345678", p_items: items, p_note: null });

  it("test_AS_120_deleted_product_returns_product_id_and_writes_nothing", async () => {
    await admin.from("products").delete().eq("id", gone);
    const r = await submit([{ product_id: keep, quantity: 1 }, { product_id: gone, quantity: 1 }]);
    expect(r.data).toMatchObject({ ok: false, error: "product_unavailable", product_id: gone });
    expect((await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count).toBe(0);
  });

  it("test_AS_120_unavailable_product_returns_id_and_name", async () => {
    const r = await submit([{ product_id: unavail, quantity: 1 }]);
    expect(r.data).toMatchObject({ ok: false, error: "product_unavailable", product_id: unavail, product_name: "Nedostupno" });
  });

  it("test_AS_109_valid_order_still_succeeds", async () => {
    expect((await submit([{ product_id: keep, quantity: 2 }])).data).toMatchObject({ ok: true });
  });
});
