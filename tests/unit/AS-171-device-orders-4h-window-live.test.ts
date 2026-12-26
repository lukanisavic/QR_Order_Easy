// @vitest-environment node
// F092: živi test granice od 4 sata za get_device_orders (anon).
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
const DEV = "dev-f092-aaaaaaaa";
const MIN = 60_000;

describe.skipIf(!have)("F092 get_device_orders prozor od 4 sata (živa baza)", () => {
  let admin: Client;
  let anon: Client;
  let vid = "", tok = "", prod = "";
  const sfx = uniqueSuffix();
  const mine = async () =>
    ((await anon.rpc("get_device_orders", { p_table_token: tok, p_device_token: DEV })).data as { note: string }[]).map((o) => o.note);
  const seed = async (note: string, minutesAgo: number) => {
    const r = (await anon.rpc("submit_order", { p_table_token: tok, p_device_token: DEV, p_items: [{ product_id: prod, quantity: 1 }], p_note: note }).throwOnError()).data as { id: string };
    await admin.from("orders").update({ created_at: new Date(Date.now() - minutesAgo * MIN).toISOString() }).eq("id", r.id).throwOnError();
  };

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    anon = createClient(url!, anonKey!, opts);
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    vid = (await admin.from("venues").insert({ name: `test-f092 ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    prod = (await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 }).select("id").single().throwOnError()).data!.id;
    tok = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single().throwOnError()).data!.token;
    await seed("svjeza", 5);
    await seed("tri-59", 3 * 60 + 59);
    await seed("cetiri-01", 4 * 60 + 1);
    await seed("pet-sati", 5 * 60);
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

  it("test_AS_171_order_just_under_4h_is_shown", async () => {
    const notes = await mine();
    expect(notes).toContain("svjeza");
    expect(notes).toContain("tri-59");
  });

  it("test_AS_171_order_just_over_4h_and_5h_are_hidden", async () => {
    const notes = await mine();
    expect(notes).not.toContain("cetiri-01");
    expect(notes).not.toContain("pet-sati");
  });

  it("test_AS_171_results_sorted_newest_first", async () => {
    expect(await mine()).toEqual(["svjeza", "tri-59"]);
  });
});
