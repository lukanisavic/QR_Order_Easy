// @vitest-environment node
// F155 (živa baza): porudžbine obrisanih stolova ostaju u get_device_orders (AS-113), razlog bez vidljivog znaka se odbija (AS-130),
// napomene se skraćuju isto kao u aplikaciji (FU-A), proizvodi imaju isti redosljed za vlasnika i gosta (AS-066).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const DEV = "dev-f155-aaaaaaaa";

describe.skipIf(!have)("F155 sitne M5 popravke (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const anon: Client = createClient(url ?? "http://localhost:54321", anonKey ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  let vid = "", userId = "", prod = "", cat = "", tokA = "", tokDel = "", tblDel = "", tblA = "";
  let staff: Client;

  const submit = (token: string, items: unknown[], note: string | null = null) =>
    anon.rpc("submit_order", { p_table_token: token, p_device_token: DEV, p_items: items, p_note: note });

  beforeAll(async () => {
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    vid = (await admin.from("venues").insert({ name: `test-f155 ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    prod = (await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 }).select("id").single().throwOnError()).data!.id;
    const a = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id, token").single().throwOnError()).data!;
    tblA = a.id; tokA = a.token;
    const d = (await admin.from("tables").insert({ venue_id: vid, number: 2, name: "Sto za brisanje" }).select("id, token").single().throwOnError()).data!;
    tblDel = d.id; tokDel = d.token;
    const email = `test-f155-${sfx}@example.invalid`;
    const password = randomPassword();
    const u = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (u.error) throw u.error;
    userId = u.data.user!.id;
    const ins = await admin.from("profiles").insert({ id: userId, role: "staff", username: `f155.${sfx}`, venue_id: vid, display_name: "Test Konobar" });
    expect(ins.error).toBeNull();
    staff = createClient(url!, anonKey!, liveOpts);
    expect((await staff.auth.signInWithPassword({ email, password })).error).toBeNull();
  }, 60_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      if (vid) {
        await step(admin.from("orders").delete().eq("venue_id", vid));
        await step(admin.from("products").delete().eq("venue_id", vid));
        await step(admin.from("tables").delete().eq("venue_id", vid));
        await step(admin.from("categories").delete().eq("venue_id", vid));
        await step(admin.from("profiles").delete().eq("venue_id", vid));
      }
      if (userId) await step(admin.auth.admin.deleteUser(userId));
      if (vid) await step(admin.from("venues").delete().eq("id", vid));
    });
  }, 60_000);

  it("test_AS_113_orders_of_a_deleted_table_stay_in_get_device_orders_with_the_saved_table_name", async () => {
    const r = await submit(tokDel, [{ product_id: prod, quantity: 1 }]);
    expect(r.data).toMatchObject({ ok: true });
    const id = (r.data as { id: string }).id;
    // pošto je porudžbina završena, sto se smije obrisati (servisni ključ zaobilazi zaštitu aktivnih porudžbina)
    expect((await admin.from("orders").update({ status: "served" }).eq("id", id)).error).toBeNull();
    expect((await admin.from("tables").delete().eq("id", tblDel)).error).toBeNull();
    // gost sa tokenom drugog (postojećeg) stola istog lokala i dalje vidi svoju porudžbinu
    const mine = await anon.rpc("get_device_orders", { p_table_token: tokA, p_device_token: DEV });
    expect(mine.error).toBeNull();
    const list = mine.data as { id: string; table_name: string }[];
    expect(list.map((o) => o.id)).toContain(id);
    expect(list.find((o) => o.id === id)!.table_name).toBe("Sto za brisanje");
    // tuđi uređaj ne vidi ništa (kontrola)
    const other = await anon.rpc("get_device_orders", { p_table_token: tokA, p_device_token: "dev-f155-bbbbbbbb" });
    expect(other.data).toEqual([]);
  }, 30_000);

  it("test_AS_130_reason_without_a_visible_character_is_refused_by_rpc_and_by_direct_update", async () => {
    for (const bad of ["\u200e", "\u00ad", "\u2800", "\u3164", "\u200b\u200e", " \u3164 \t"]) {
      const o = (await admin.from("orders").insert({ venue_id: vid, table_id: tblA, device_token: "dev-f155-cccccccc" }).select("id").single()).data!.id;
      const r = await staff.rpc("set_order_status", { p_order_id: o, p_new_status: "rejected", p_reason: bad });
      expect(r.error).toBeNull();
      expect(r.data).toMatchObject({ ok: false, error: "reason_required" });
      const direct = await staff.from("orders").update({ status: "rejected", reject_reason: bad }).eq("id", o).select();
      expect(direct.error).not.toBeNull(); // okidač baze
      const row = (await admin.from("orders").select("status, reject_reason").eq("id", o).single()).data!;
      expect(row).toMatchObject({ status: "pending", reject_reason: null });
    }
  }, 60_000);

  it("test_AS_130_reason_with_one_visible_character_is_accepted_and_trimmed", async () => {
    const o = (await admin.from("orders").insert({ venue_id: vid, table_id: tblA, device_token: "dev-f155-cccccccc" }).select("id").single()).data!.id;
    const r = await staff.rpc("set_order_status", { p_order_id: o, p_new_status: "rejected", p_reason: "\u200e Nema\u3164 \n" });
    expect(r.data).toMatchObject({ ok: true });
    const row = (await admin.from("orders").select("status, reject_reason").eq("id", o).single()).data!;
    expect(row.status).toBe("rejected");
    expect(row.reject_reason).toContain("Nema");
  }, 30_000);

  it("test_AS_174_item_note_of_200_chars_with_newline_or_nbsp_at_the_edges_is_accepted_and_stored_trimmed", async () => {
    for (const edge of ["\n", "\t", "\u00a0", "\r\n", "\u200b"]) {
      const note = edge + "a".repeat(200) + edge;
      const r = await submit(tokA, [{ product_id: prod, quantity: 1, note }], note);
      expect(r.data, JSON.stringify(edge)).toMatchObject({ ok: true });
      const id = (r.data as { id: string }).id;
      const o = (await admin.from("orders").select("note").eq("id", id).single()).data!;
      const it = (await admin.from("order_items").select("note").eq("order_id", id)).data!;
      expect(o.note).toHaveLength(200);
      expect(it[0].note).toHaveLength(200);
      expect(it[0].note).toBe("a".repeat(200));
    }
  }, 60_000);

  it("test_AS_174_201_chars_after_trim_is_refused_and_whitespace_only_note_is_stored_as_null", async () => {
    const tooLong = "\n" + "a".repeat(201) + "\n";
    expect((await submit(tokA, [{ product_id: prod, quantity: 1, note: tooLong }])).data).toMatchObject({ ok: false, error: "note_too_long" });
    expect((await submit(tokA, [{ product_id: prod, quantity: 1 }], tooLong)).data).toMatchObject({ ok: false, error: "note_too_long" });
    const r = await submit(tokA, [{ product_id: prod, quantity: 1, note: " \n\t\u00a0" }], "\n ");
    expect(r.data).toMatchObject({ ok: true });
    const id = (r.data as { id: string }).id;
    expect((await admin.from("orders").select("note").eq("id", id).single()).data!.note).toBeNull();
    expect((await admin.from("order_items").select("note").eq("order_id", id)).data![0].note).toBeNull();
  }, 30_000);

  it("test_AS_066_guest_and_owner_see_products_with_the_same_position_in_the_same_order", async () => {
    const t0 = Date.now() - 120_000;
    // abecedno obrnut od vremena kreiranja: "A-druga" je kreiran poslije "Z-prva"
    await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Z-prva", price: 1, position: 50, created_at: new Date(t0).toISOString() });
    await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "A-druga", price: 1, position: 50, created_at: new Date(t0 + 10_000).toISOString() });
    const owner = (await admin.from("products").select("name").eq("venue_id", vid).order("position").order("created_at").order("id")).data!.map((p) => p.name);
    const guest = ((await anon.rpc("get_guest_menu", { p_token: tokA })).data.products as { name: string }[]).map((p) => p.name);
    expect(guest).toEqual(owner);
    expect(guest.indexOf("Z-prva")).toBeLessThan(guest.indexOf("A-druga"));
  }, 30_000);
});
