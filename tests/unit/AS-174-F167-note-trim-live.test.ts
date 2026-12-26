// @vitest-environment node
// F167 (M6 FU-4 i): živa baza mjeri dužinu napomene poslije btrim (opšta i stavke), kao što je i upisuje.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { loudCleanup } from "../helpers/loud-cleanup";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const DEV = "dev-f167n-12345678";

describe.skipIf(!have)("F167 napomena: dužina poslije trim-a (živa baza)", () => {
  let admin: Client;
  let anon: Client;
  let vid = "", tok = "", product = "";
  const sfx = uniqueSuffix();
  const count = async () => (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count;
  const submit = (note: string | null, itemNote?: string) =>
    anon.rpc("submit_order", {
      p_table_token: tok,
      p_device_token: DEV,
      p_items: [{ product_id: product, quantity: 1, ...(itemNote !== undefined ? { note: itemNote } : {}) }],
      p_note: note,
    });

  beforeAll(async () => {
    admin = createClient(url!, secret!, liveOpts);
    anon = createClient(url!, anonKey!, liveOpts);
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    const v = await retryNet(async () => admin.from("venues").insert({ name: `test-f167n ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError());
    vid = v.data!.id;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    product = (await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 }).select("id").single().throwOnError()).data!.id;
    tok = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single().throwOnError()).data!.token;
  }, 60_000);
  afterAll(async () => {
    if (!vid) return;
    await loudCleanup(async (step) => {
      await step(admin.from("orders").delete().eq("venue_id", vid));
      await step(admin.from("products").delete().eq("venue_id", vid));
      await step(admin.from("tables").delete().eq("venue_id", vid));
      await step(admin.from("categories").delete().eq("venue_id", vid));
      await step(admin.from("venues").delete().eq("id", vid));
    });
  }, 60_000);

  it("test_AS_174_general_note_of_200_chars_with_surrounding_spaces_is_accepted_and_stored_trimmed", async () => {
    const r = await submit("     " + "a".repeat(200) + "      ");
    expect(r.data).toMatchObject({ ok: true });
    expect((await admin.from("orders").select("note").eq("id", r.data.id).single()).data!.note).toBe("a".repeat(200));
  }, 60_000);

  it("test_AS_174_item_note_of_200_chars_with_surrounding_spaces_is_accepted_and_stored_trimmed", async () => {
    const r = await submit(null, "  " + "b".repeat(200) + "  ");
    expect(r.data).toMatchObject({ ok: true });
    const items = (await admin.from("order_items").select("note").eq("order_id", r.data.id)).data!;
    expect(items[0].note).toBe("b".repeat(200));
  }, 60_000);

  it("test_AS_174_201_chars_after_trim_are_still_rejected_for_both_notes_and_nothing_is_written", async () => {
    const before = await count();
    expect((await submit("  " + "a".repeat(201) + "  ")).data).toMatchObject({ ok: false, error: "note_too_long" });
    expect((await submit(null, " " + "b".repeat(201) + " ")).data).toMatchObject({ ok: false, error: "note_too_long" });
    expect(await count()).toBe(before);
  }, 60_000);
});
