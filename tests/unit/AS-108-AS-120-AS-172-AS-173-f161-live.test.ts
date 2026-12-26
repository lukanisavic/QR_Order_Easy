// @vitest-environment node
// F161: živi testovi koji hvataju stvarne kvarove: nema djelimične porudžbine (sve stavke se provjeravaju)
// i istovremeni zahtjev karticom i kešom daje tačno jedan red.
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
const DEV = "dev-f161-aaaaaaaa";

describe.skipIf(!have)("F161 živi testovi (nema djelimične porudžbine, kartica+keš istovremeno)", () => {
  let admin: Client;
  let anon: Client;
  let vid = "", otherVid = "", tok = "", tableId = "";
  let ok1 = "", ok2 = "", ok3 = "", unavailable = "", hidden = "", foreign = "";
  const sfx = uniqueSuffix();
  const submit = (items: unknown) =>
    anon.rpc("submit_order", { p_table_token: tok, p_device_token: DEV, p_items: items, p_note: null });
  const orders = async () => (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count;
  const orderItems = async () => {
    const o = (await admin.from("orders").select("id").eq("venue_id", vid)).data ?? [];
    if (o.length === 0) return 0;
    return (await admin.from("order_items").select("id", { count: "exact", head: true }).in("order_id", o.map((x) => x.id))).count;
  };
  const reqCount = async (kind: string) =>
    (await admin.from("service_requests").select("id").eq("table_id", tableId).eq("device_token", DEV).eq("kind", kind)).data?.length ?? 0;

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    anon = createClient(url!, anonKey!, opts);
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    vid = (await admin.from("venues").insert({ name: `test-f161 ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    otherVid = (await admin.from("venues").insert({ name: `test-f161b ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    const ocat = (await admin.from("categories").insert({ venue_id: otherVid, name: "X" }).select("id").single().throwOnError()).data!.id;
    const mk = async (name: string, price: number, extra = {}) =>
      (await admin.from("products").insert({ venue_id: vid, category_id: cat, name, price, ...extra }).select("id").single().throwOnError()).data!.id as string;
    ok1 = await mk("Espresso", 1.5);
    ok2 = await mk("Sok", 3.5);
    ok3 = await mk("Voda", 1);
    unavailable = await mk("Nema ga", 2, { is_unavailable: true });
    hidden = await mk("Skriveno", 2, { is_hidden: true });
    foreign = (await admin.from("products").insert({ venue_id: otherVid, category_id: ocat, name: "Tuđe", price: 9 }).select("id").single().throwOnError()).data!.id;
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id,token").single().throwOnError()).data!;
    tok = t.token; tableId = t.id;
  });
  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of [vid, otherVid]) {
        if (!v) continue;
        await step(admin.from("service_requests").delete().eq("venue_id", v));
        await step(admin.from("orders").delete().eq("venue_id", v));
        await step(admin.from("products").delete().eq("venue_id", v));
        await step(admin.from("tables").delete().eq("venue_id", v));
        await step(admin.from("categories").delete().eq("venue_id", v));
        await step(admin.from("venues").delete().eq("id", v));
      }
    });
  });

  it("test_AS_120_invalid_item_at_any_position_rejects_whole_order_and_writes_nothing", async () => {
    const good = (id: string) => ({ product_id: id, quantity: 1 });
    const bads = [unavailable, hidden, foreign];
    for (const bad of bads) {
      // neispravna stavka na prvom, srednjem i posljednjem mjestu: sve stavke se moraju provjeriti
      const layouts = [
        [good(ok1), good(ok2), good(bad)],
        [good(ok1), good(bad), good(ok3)],
        [good(bad), good(ok2), good(ok3)],
      ];
      for (const items of layouts) {
        const r = await submit(items);
        expect(r.error).toBeNull();
        expect(r.data).toMatchObject({ ok: false, error: "product_unavailable" });
        expect(await orders()).toBe(0);
        expect(await orderItems()).toBe(0);
      }
    }
  });

  it("test_AS_108_AS_120_all_valid_items_are_stored_together_in_one_order", async () => {
    const r = await submit([{ product_id: ok1, quantity: 2 }, { product_id: ok2, quantity: 1 }, { product_id: ok3, quantity: 3 }]);
    expect(r.data).toMatchObject({ ok: true });
    expect(await orders()).toBe(1);
    expect(await orderItems()).toBe(3);
  });

  it("test_AS_173_parallel_card_and_cash_request_stores_exactly_one_row", async () => {
    await admin.from("service_requests").delete().eq("venue_id", vid);
    for (let round = 0; round < 3; round++) {
      await admin.from("service_requests").delete().eq("venue_id", vid);
      const call = (kind: string) => anon.rpc("create_service_request", { p_table_token: tok, p_device_token: DEV, p_kind: kind });
      const rs = await Promise.all([call("pay_card"), call("pay_cash"), call("pay_card"), call("pay_cash")]);
      const oks = rs.filter((r) => (r.data as { ok: boolean }).ok).length;
      expect(oks).toBe(1);
      expect(rs.filter((r) => !(r.data as { ok: boolean }).ok).every((r) => (r.data as { error: string }).error === "cooldown")).toBe(true);
      expect((await reqCount("pay_card")) + (await reqCount("pay_cash"))).toBe(1);
    }
  });

  it("test_AS_172_parallel_waiter_requests_store_exactly_one_row", async () => {
    await admin.from("service_requests").delete().eq("venue_id", vid);
    const rs = await Promise.all([1, 2, 3].map(() => anon.rpc("create_service_request", { p_table_token: tok, p_device_token: DEV, p_kind: "waiter" })));
    expect(rs.filter((r) => (r.data as { ok: boolean }).ok).length).toBe(1);
    expect(await reqCount("waiter")).toBe(1);
  });
});
