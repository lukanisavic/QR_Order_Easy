// @vitest-environment node
// F151: živi RPC submit_order — zaključavanje proizvoda, idempotencija, zbir količina, očekivane cijene.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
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
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });
const opts = liveOpts;

describe.skipIf(!have)("F151 submit_order robustnost (živa baza)", () => {
  let admin: Client, anon: Client;
  let vid = "", tok1 = "", tok2 = "", a = "", b = "", cat = "";
  const dev = "dev-f151-aaaaaaaa";
  const count = async () => {
    const r = await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid);
    return r.count ?? 0;
  };
  const submit = (items: unknown, extra: Record<string, unknown> = {}, token = tok1, device = dev) =>
    anon.rpc("submit_order", { p_table_token: token, p_device_token: device, p_items: items, p_note: null, ...extra });

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    anon = createClient(url!, anonKey!, opts);
    const sfx = uniqueSuffix();
    vid = (await admin.from("venues").insert({ name: `test-f151 ${sfx}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select("id").single().throwOnError()).data!.id;
    cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    a = (await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Kafa", price: 2 }).select("id").single().throwOnError()).data!.id;
    b = (await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Sok", price: 3 }).select("id").single().throwOnError()).data!.id;
    tok1 = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single().throwOnError()).data!.token;
    tok2 = (await admin.from("tables").insert({ venue_id: vid, number: 2, name: "Sto 2" }).select("token").single().throwOnError()).data!.token;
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

  it("test_AS_108_empty_cart_rejected_and_nothing_written", async () => {
    const before = await count();
    expect((await submit([])).data).toMatchObject({ ok: false, error: "empty_cart" });
    expect(await count()).toBe(before);
  });

  it("test_AS_176_same_product_in_several_rows_is_summed", async () => {
    const before = await count();
    const r = await submit([{ product_id: a, quantity: 15 }, { product_id: a, quantity: 6 }]);
    expect(r.data).toMatchObject({ ok: false, error: "invalid_quantity" });
    expect(await count()).toBe(before);
    expect((await submit([{ product_id: a, quantity: 10 }, { product_id: a, quantity: 10 }])).data).toMatchObject({ ok: true });
  });

  it("test_AS_176_same_uuid_in_upper_and_lower_case_is_one_product_sum_21_rejected", async () => {
    const before = await count();
    const r = await submit([{ product_id: a, quantity: 11 }, { product_id: a.toUpperCase(), quantity: 10 }]);
    expect(r.data).toMatchObject({ ok: false, error: "invalid_quantity" });
    expect(await count()).toBe(before);
  });

  it("test_AS_176_single_line_over_20_rejected", async () => {
    expect((await submit([{ product_id: a, quantity: 21 }])).data).toMatchObject({ ok: false, error: "invalid_quantity" });
  });

  it("test_AS_121_changed_price_writes_nothing_and_returns_new_price", async () => {
    const before = await count();
    const r = await submit([{ product_id: a, quantity: 1 }], { p_expected_prices: { [a]: 1.5 } });
    expect(r.data).toMatchObject({ ok: false, error: "price_changed" });
    expect(r.data.changes).toEqual([{ product_id: a, name: "Kafa", price: 2 }]);
    expect(await count()).toBe(before);
  });

  it("test_AS_121_matching_expected_price_accepted_and_db_price_stored", async () => {
    const r = await submit([{ product_id: a, quantity: 1, price: 0.01 }], { p_expected_prices: { [a]: 2 } });
    expect(r.data).toMatchObject({ ok: true });
    const it = await admin.from("order_items").select("price_snapshot").eq("order_id", r.data.id).single();
    expect(Number(it.data!.price_snapshot)).toBe(2);
  });

  it("test_AS_120_deleted_product_between_checks_never_leaves_partial_order", async () => {
    const gone = (await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Nestaje", price: 4 }).select("id").single()).data!.id;
    const before = await count();
    const [r] = await Promise.all([
      submit([{ product_id: a, quantity: 1 }, { product_id: gone, quantity: 1 }]),
      admin.from("products").delete().eq("id", gone),
    ]);
    const orders = await admin.from("orders").select("id, order_items(product_id)").eq("venue_id", vid);
    // Ili je porudžbina potpuna (obje stavke), ili nije upisana nikako; nikad bez stavke.
    for (const o of orders.data ?? []) expect((o.order_items as unknown[]).length).toBeGreaterThan(0);
    if (r.data.ok) expect(await count()).toBe(before + 1);
    else expect(await count()).toBe(before);
  });

  it("test_AS_120_deleted_product_is_named_by_id_and_rejected", async () => {
    const gone = (await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Obrisan", price: 4 }).select("id").single()).data!.id;
    await admin.from("products").delete().eq("id", gone);
    expect((await submit([{ product_id: gone, quantity: 1 }])).data).toMatchObject({ ok: false, error: "product_unavailable", product_id: gone });
  });

  it("test_AS_108_idempotent_retry_returns_same_order", async () => {
    const key = `key-${Date.now()}-retry`;
    const r1 = await submit([{ product_id: b, quantity: 1 }], { p_idempotency_key: key });
    const r2 = await submit([{ product_id: b, quantity: 1 }], { p_idempotency_key: key });
    expect(r1.data.ok).toBe(true);
    expect(r2.data).toEqual(r1.data);
    expect((await admin.from("orders").select("id", { count: "exact", head: true }).eq("idempotency_key", key)).count).toBe(1);
  });

  it("test_AS_108_two_concurrent_submits_with_same_key_create_one_order", async () => {
    const key = `key-${Date.now()}-concurrent`;
    const rs = await Promise.all([1, 2, 3].map(() => submit([{ product_id: b, quantity: 1 }], { p_idempotency_key: key })));
    expect(rs.every((r) => r.data.ok === true)).toBe(true);
    expect(new Set(rs.map((r) => r.data.id)).size).toBe(1);
    expect((await admin.from("orders").select("id", { count: "exact", head: true }).eq("idempotency_key", key)).count).toBe(1);
  });

  it("test_AS_108_same_key_from_other_table_or_device_makes_separate_order", async () => {
    const key = `key-${Date.now()}-scope`;
    const r1 = await submit([{ product_id: b, quantity: 1 }], { p_idempotency_key: key });
    const r2 = await submit([{ product_id: b, quantity: 1 }], { p_idempotency_key: key }, tok2);
    const r3 = await submit([{ product_id: b, quantity: 1 }], { p_idempotency_key: key }, tok1, "dev-f151-bbbbbbbb");
    expect(new Set([r1.data.id, r2.data.id, r3.data.id]).size).toBe(3);
  });

  it("test_AS_118_AS_121_call_without_new_params_still_works", async () => {
    expect((await submit([{ product_id: b, quantity: 2 }])).data).toMatchObject({ ok: true });
  });
});
