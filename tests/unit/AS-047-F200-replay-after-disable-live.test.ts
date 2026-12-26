// @vitest-environment node
// F200 (M9 scrutiny FU-7): ponovljeno slanje poslije isključenja stola/lokala u pravoj bazi (sopstveni test lokal).
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { loudCleanup } from "../helpers/loud-cleanup";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");

describe.skipIf(!have)("F200 ponavljanje slanja poslije isključenja (živa baza, anon)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const anon = createClient(url ?? "http://localhost:54321", anonKey ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  let venueId = "", tableId = "", token = "", product = "";
  const send = (key: string) =>
    anon.rpc("submit_order", { p_table_token: token, p_device_token: "dev-f200-12345678", p_items: [{ product_id: product, quantity: 1 }], p_idempotency_key: key });
  const count = async () => (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", venueId)).count;

  beforeAll(async () => {
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    venueId = (await admin.from("venues").insert({ name: `test-f200 ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    const cat = (await admin.from("categories").insert({ venue_id: venueId, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    product = (await admin.from("products").insert({ venue_id: venueId, category_id: cat, name: "Kafa", price: 1 }).select("id").single().throwOnError()).data!.id;
    const t = (await admin.from("tables").insert({ venue_id: venueId, number: 1, name: "Sto 1" }).select("id,token").single().throwOnError()).data!;
    tableId = t.id;
    token = t.token;
  });
  afterAll(async () => {
    if (!venueId) return;
    await loudCleanup(async (step) => {
      for (const table of ["orders", "products", "tables", "categories"]) await step(admin.from(table).delete().eq("venue_id", venueId));
      await step(admin.from("venues").delete().eq("id", venueId));
    });
  });

  it("test_AS_047_replay_of_an_accepted_order_returns_it_after_disable_and_a_new_order_is_refused", async () => {
    const first = (await send("key-f200-first")).data;
    expect(first).toMatchObject({ ok: true });

    await admin.from("tables").update({ is_active: false }).eq("id", tableId);
    expect((await send("key-f200-first")).data).toEqual(first);
    expect((await send("key-f200-table")).data).toMatchObject({ ok: false, error: "table_inactive" });
    await admin.from("tables").update({ is_active: true }).eq("id", tableId);

    expect((await admin.from("venues").update({ status: "disabled" }).eq("id", venueId)).error).toBeNull();
    expect((await send("key-f200-first")).data).toEqual(first);
    expect((await send("key-f200-venue")).data).toMatchObject({ ok: false, error: "venue_disabled" });
    expect(await count()).toBe(1);
  });
});
