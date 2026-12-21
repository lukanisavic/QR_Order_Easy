// @vitest-environment node
// F098 (AS-180): živi test RPC-a table_payment_total (prave JWT sesije; baza računa, RLS ograničava na lokal korisnika).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { fetchTableTotal } from "@/lib/staff/table-total";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const opts = liveOpts;

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();

describe.skipIf(!have)("F098 ukupan iznos stola (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "";
  let staffA: Client, staffB: Client;
  let n = 0;

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () => admin.from("venues").insert({ name: `F098 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkStaff(venue_id: string, tag: string) {
    const email = `f098-${tag}-${sfx}@example.invalid`;
    const password = `Pw-${sfx}-${tag}-Aa1!`;
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin.from("profiles").insert({ id: data.user.id, role: "staff", username: `f098${tag}.${sfx}`, venue_id, display_name: tag });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, opts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }
  async function mkTable(venue: string) {
    const { data, error } = await admin.from("tables").insert({ venue_id: venue, number: ++n, name: `Sto ${n}` }).select("id").single();
    if (error || !data) throw error;
    return data.id as string;
  }
  /** Porudžbina sa jednom stavkom (cijena × količina); vremena u minutama unazad. */
  async function mkOrder(venue: string, table: string, o: { status: string; created: number; served?: number; rejected?: number; price?: number; qty?: number }) {
    const { data, error } = await admin
      .from("orders")
      .insert({
        venue_id: venue, table_id: table, device_token: "dev-f098-aaaaaaaa", status: o.status,
        created_at: ago(o.created),
        served_at: o.served != null ? ago(o.served) : null,
        rejected_at: o.rejected != null ? ago(o.rejected) : null,
      })
      .select("id")
      .single();
    if (error || !data) throw error;
    const it = await admin.from("order_items").insert({ order_id: data.id, name_snapshot: "Stavka", price_snapshot: o.price ?? 1.5, quantity: o.qty ?? 1 });
    expect(it.error).toBeNull();
    return data.id as string;
  }
  async function mkReq(venue: string, table: string, kind: string, created: number, resolved?: number) {
    const { data, error } = await admin
      .from("service_requests")
      .insert({ venue_id: venue, table_id: table, device_token: "dev-f098-aaaaaaaa", kind, created_at: ago(created), resolved_at: resolved != null ? ago(resolved) : null })
      .select("id")
      .single();
    if (error || !data) throw error;
    return data.id as string;
  }
  const total = async (c: Client, t: string) => fetchTableTotal(c as never, t);

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    staffA = await mkStaff(A, "sa");
    staffB = await mkStaff(B, "sb");
  }, 60_000);

  afterAll(async () => {
    for (const v of venueIds) {
      await admin.from("service_requests").delete().eq("venue_id", v);
      const os = await admin.from("orders").select("id").eq("venue_id", v);
      for (const o of os.data ?? []) await admin.from("order_items").delete().eq("order_id", o.id);
      await admin.from("orders").delete().eq("venue_id", v);
      await admin.from("tables").delete().eq("venue_id", v);
    }
    for (const v of venueIds) await admin.from("profiles").delete().eq("venue_id", v);
    for (const u of userIds) await admin.auth.admin.deleteUser(u);
    for (const v of venueIds) await admin.from("venues").delete().eq("id", v);
  }, 60_000);

  it("test_AS_180_two_served_orders_then_payment_request_sums_both_in_cents", async () => {
    const t = await mkTable(A);
    await mkOrder(A, t, { status: "served", created: 50, served: 20, price: 3.5, qty: 2 }); // 7,00
    await mkOrder(A, t, { status: "served", created: 40, served: 10, price: 8.1, qty: 2 }); // 16,20 (0,1 ne kvari zbir)
    await mkReq(A, t, "pay_card", 5);
    expect(await total(staffA, t)).toEqual({ totalCents: 2320, unservedCount: 0 });
  });

  it("test_AS_180_table_freed_by_resolved_payment_ignores_old_amount_for_new_guests", async () => {
    const t = await mkTable(A);
    await mkOrder(A, t, { status: "served", created: 120, served: 100, price: 9, qty: 1 });
    await mkReq(A, t, "pay_cash", 95, 90); // plaćeno i riješeno: sto slobodan u -90 min
    await mkOrder(A, t, { status: "served", created: 60, served: 30, price: 2, qty: 3 }); // novi gosti: 6,00
    await mkReq(A, t, "pay_card", 5);
    expect(await total(staffA, t)).toEqual({ totalCents: 600, unservedCount: 0 });
  });

  it("test_AS_180_payment_resolved_while_table_was_still_busy_does_not_free_it", async () => {
    const t = await mkTable(A);
    await mkOrder(A, t, { status: "served", created: 100, served: 80, price: 4, qty: 1 });
    await mkOrder(A, t, { status: "ready", created: 90 }); // aktivna dok je plaćanje riješeno
    await mkReq(A, t, "pay_cash", 95, 85);
    await mkReq(A, t, "pay_card", 5);
    const r = await total(staffA, t);
    expect(r.totalCents).toBe(400);
    expect(r.unservedCount).toBe(1);
  });

  it("test_AS_180_rejected_orders_are_not_counted", async () => {
    const t = await mkTable(A);
    await mkOrder(A, t, { status: "served", created: 30, served: 10, price: 5, qty: 1 });
    await mkOrder(A, t, { status: "rejected", created: 30, rejected: 25, price: 50, qty: 1 });
    await mkReq(A, t, "pay_card", 5);
    expect(await total(staffA, t)).toEqual({ totalCents: 500, unservedCount: 0 });
  });

  it("test_AS_180_unserved_order_is_not_added_but_is_counted_for_the_note", async () => {
    const t = await mkTable(A);
    await mkOrder(A, t, { status: "served", created: 30, served: 10, price: 5, qty: 1 });
    await mkOrder(A, t, { status: "pending", created: 3, price: 70, qty: 1 });
    await mkOrder(A, t, { status: "preparing", created: 3, price: 70, qty: 1 });
    await mkReq(A, t, "pay_card", 2);
    expect(await total(staffA, t)).toEqual({ totalCents: 500, unservedCount: 2 });
  });

  it("test_AS_180_other_table_and_other_venue_do_not_affect_the_amount", async () => {
    const t1 = await mkTable(A);
    const t2 = await mkTable(A);
    const tb = await mkTable(B);
    await mkOrder(A, t1, { status: "served", created: 30, served: 10, price: 5, qty: 1 });
    await mkOrder(A, t2, { status: "served", created: 30, served: 10, price: 99, qty: 1 });
    await mkOrder(B, tb, { status: "served", created: 30, served: 10, price: 77, qty: 1 });
    await mkReq(A, t1, "pay_card", 2);
    expect((await total(staffA, t1)).totalCents).toBe(500);
    // osoblje drugog lokala ne vidi ništa tuđe: RLS daje nulu, ne tuđi iznos
    expect(await total(staffB, t1)).toEqual({ totalCents: 0, unservedCount: 0 });
    expect(await total(staffA, tb)).toEqual({ totalCents: 0, unservedCount: 0 });
  });

  it("test_AS_180_two_payment_requests_of_same_table_see_the_same_amount_and_amount_grows_when_another_order_is_served", async () => {
    const t = await mkTable(A);
    await mkOrder(A, t, { status: "served", created: 30, served: 10, price: 5, qty: 1 });
    await mkReq(A, t, "pay_card", 4);
    await mkReq(A, t, "pay_cash", 3);
    const before = await total(staffA, t);
    expect(before.totalCents).toBe(500);
    const o = await mkOrder(A, t, { status: "ready", created: 2, price: 2.5, qty: 2 });
    expect((await total(staffA, t)).unservedCount).toBe(1);
    const up = await admin.from("orders").update({ status: "served", served_at: new Date().toISOString() }).eq("id", o);
    expect(up.error).toBeNull();
    expect(await total(staffA, t)).toEqual({ totalCents: 1000, unservedCount: 0 });
  });

  it("test_AS_180_anonymous_caller_cannot_use_the_function", async () => {
    const t = await mkTable(A);
    const anon: Client = createClient(url!, anonKey!, opts);
    const r = await anon.rpc("table_payment_total", { p_table_id: t });
    expect(r.error).not.toBeNull();
  });
});
