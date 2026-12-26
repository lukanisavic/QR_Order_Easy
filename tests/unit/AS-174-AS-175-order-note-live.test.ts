// @vitest-environment node
// F094: živi test opšte napomene porudžbine preko RPC submit_order (anon) i prikaza osoblju.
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
const opts = liveOpts;
const DEV = "dev-f094-12345678";

describe.skipIf(!have)("F094 opšta napomena porudžbine (živa baza)", () => {
  let admin: Client;
  let anon: Client;
  let vid = "", tok = "", product = "";
  const sfx = uniqueSuffix();
  const count = async () => (await admin.from("orders").select("id", { count: "exact", head: true }).eq("venue_id", vid)).count;
  const submit = (note: string | null, items?: unknown) =>
    anon.rpc("submit_order", { p_table_token: tok, p_device_token: DEV, p_items: items ?? [{ product_id: product, quantity: 1 }], p_note: note });
  const noteOf = async (id: string) => (await admin.from("orders").select("note").eq("id", id).single()).data!.note as string | null;

  // Seed: svaki insert provjerava `error` (ne puca na null data) i ponavlja se samo na mrežnoj grešci
  async function seed<T>(label: string, run: () => PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
    const r = await retryNet(run);
    if (r.error || r.data == null) throw new Error(`seed ${label} nije uspio: ${r.error?.message ?? "prazan odgovor"}`);
    return r.data;
  }

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    anon = createClient(url!, anonKey!, opts);
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    vid = (await seed<{ id: string }>("venue", () => admin.from("venues").insert({ name: `test-f094 ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single())).id;
    const cat = (await seed<{ id: string }>("category", () => admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single())).id;
    product = (await seed<{ id: string }>("product", () => admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 }).select("id").single())).id;
    tok = (await seed<{ token: string }>("table", () => admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("token").single())).token;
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

  it("test_AS_174_exactly_200_chars_accepted_and_stored", async () => {
    const note = "a".repeat(200);
    const r = await submit(note);
    expect(r.data.ok).toBe(true);
    expect(await noteOf(r.data.id)).toBe(note);
  });

  it("test_AS_174_201_chars_rejected_and_no_order_written", async () => {
    const before = await count();
    const r = await submit("a".repeat(201));
    expect(r.data).toMatchObject({ ok: false, error: "note_too_long" });
    expect(await count()).toBe(before);
  });

  it("test_AS_174_diacritics_and_emoji_count_like_the_form_one_character_each", async () => {
    const ok = "😀".repeat(100) + "č".repeat(100); // 200 tačaka koda (300 UTF-16 jedinica)
    const r = await submit(ok);
    expect(r.data.ok).toBe(true);
    expect(await noteOf(r.data.id)).toBe(ok);
    const before = await count();
    expect((await submit("😀".repeat(201))).data).toMatchObject({ ok: false, error: "note_too_long" });
    expect(await count()).toBe(before);
  });

  it("test_AS_174_whitespace_only_note_means_no_note_and_text_is_trimmed", async () => {
    const a = await submit("     ");
    expect(a.data.ok).toBe(true);
    expect(await noteOf(a.data.id)).toBeNull();
    const b = await submit("  za terasu ");
    expect(await noteOf(b.data.id)).toBe("za terasu");
    const c = await submit(null);
    expect(await noteOf(c.data.id)).toBeNull();
  });

  it("test_AS_175_staff_query_returns_order_note_and_item_note_separately_html_untouched", async () => {
    const html = "<b>x</b> & <script>alert(1)</script>\nsecond line " + "W".repeat(60);
    const r = await submit(html, [{ product_id: product, quantity: 1, note: "bez šećera" }]);
    expect(r.data.ok).toBe(true);
    const { fetchOrderById } = await import("@/lib/staff/orders-query");
    const order = await fetchOrderById(admin as never, vid, r.data.id);
    expect(order?.note).toBe(html);
    expect(order?.items[0].note).toBe("bez šećera");
  });
});
