// @vitest-environment node
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
const opts = liveOpts;

describe.skipIf(!have)("AS-057 / AS-059 porudžbine i stolovi su izolovani po lokalu (živa baza)", () => {
  const anon = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
  const admin = createClient((url ?? "http://localhost:54321"), (secret ?? "missing"), opts);
  const suffix = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];

  const mkVenue = (...a: Parameters<typeof mkVenueRaw>) => retryNet(() => mkVenueRaw(...a));
  // F199: lokal mora biti aktivan; kod lokala na čekanju RLS ionako ništa ne vraća, pa provjere izolacije ne bi ništa dokazale.
  async function mkVenueRaw() {
    const { data, error } = await admin.from("venues").insert({ name: `test-f010 ${suffix}`, status: "active" }).select().single();
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id;
  }
  const mkTable = (...a: Parameters<typeof mkTableRaw>) => retryNet(() => mkTableRaw(...a));
  async function mkTableRaw(venue_id: string, number = 1) {
    const { data, error } = await admin.from("tables").insert({ venue_id, name: `Sto ${number}`, number }).select().single();
    if (error || !data) throw error;
    return data;
  }
  const mkOrder = (...a: Parameters<typeof mkOrderRaw>) => retryNet(() => mkOrderRaw(...a));
  async function mkOrderRaw(venue_id: string, table_id: string, extra: Record<string, unknown> = {}) {
    return admin.from("orders").insert({ venue_id, table_id, device_token: "device-token-1", ...extra }).select().single();
  }
  const userClient = (...a: Parameters<typeof userClientRaw>) => retryNet(() => userClientRaw(...a));
  async function userClientRaw(venue_id: string, role: "owner" | "staff", tag: string) {
    const email = `test-f010-${tag}-${suffix}@example.invalid`;
    const password = randomPassword();
    // prolazni mrežni prekid ("fetch failed") ne smije rušiti suite: do 3 pokušaja
    let created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    for (let i = 0; i < 2 && created.error && /fetch failed/i.test(created.error.message); i++) {
      await new Promise((r) => setTimeout(r, 1000));
      created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    }
    const { data, error } = created;
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin
      .from("profiles")
      .insert({ id: data.user.id, role, username: `f10${tag}.${suffix}`, venue_id, display_name: `Ime ${tag}` });
    expect(ins.error).toBeNull();
    const c = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
    const si = await c.auth.signInWithPassword({ email, password });
    expect(si.error).toBeNull();
    return { client: c, id: data.user.id };
  }

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  });

  it("test_AS_057_owner_of_venue_A_and_anon_cannot_read_orders_of_venue_B", async () => {
    const a = await mkVenue();
    const b = await mkVenue();
    const tb = await mkTable(b);
    const ob = (await mkOrder(b, tb.id)).data!;
    const seedItem = await admin.from("order_items").insert({ order_id: ob.id, name_snapshot: "Kafa", price_snapshot: 2.5, quantity: 1 });
    expect(seedItem.error).toBeNull();
    const sr = await admin.from("service_requests").insert({ venue_id: b, table_id: tb.id, device_token: "device-token-1", kind: "waiter" });
    expect(sr.error).toBeNull();
    const ta = await mkTable(a);
    const { client: ownerA } = await userClient(a, "owner", "o");
    // kontrola: sesija vlasnika je živa i vidi svoje, pa prazan odgovor ispod znači da je tuđe zaista skriveno
    expect((await ownerA.from("tables").select("id")).data).toEqual([{ id: ta.id }]);

    for (const client of [anon, ownerA]) {
      for (const t of ["orders", "order_items", "service_requests"] as const) {
        const r = await client.from(t).select("*");
        expect(r.data ?? []).toHaveLength(0);
      }
      const byId = await client.from("orders").select("*").eq("id", ob.id);
      expect(byId.data ?? []).toHaveLength(0);
      const up = await client.from("orders").update({ status: "rejected" }).eq("id", ob.id).select();
      expect(up.data ?? []).toHaveLength(0);
    }
    const still = await admin.from("orders").select("status").eq("id", ob.id).single();
    expect(still.data?.status).toBe("pending");
  });

  it("test_AS_059_staff_of_venue_A_cannot_see_orders_or_tables_of_venue_B", async () => {
    const a = await mkVenue();
    const b = await mkVenue();
    const tb = await mkTable(b);
    const ob = (await mkOrder(b, tb.id)).data!;
    const { client: staffA } = await userClient(a, "staff", "s");

    for (const client of [anon, staffA]) {
      const t = await client.from("tables").select("*").eq("id", tb.id);
      expect(t.data ?? []).toHaveLength(0);
      const o = await client.from("orders").select("*").eq("id", ob.id);
      expect(o.data ?? []).toHaveLength(0);
      const ins = await client.from("tables").insert({ venue_id: b, name: "Hack", number: 99 });
      expect(ins.error).not.toBeNull();
      const insO = await client
        .from("orders")
        .insert({ venue_id: b, table_id: tb.id, device_token: "device-token-1" });
      expect(insO.error).not.toBeNull();
    }
    const cnt = await admin.from("tables").select("id").eq("venue_id", b);
    expect(cnt.data).toHaveLength(1);
  });

  it("test_AS_057_failure_constraints_reject_invalid_input", async () => {
    const a = await mkVenue();
    const b = await mkVenue();
    const ta = await mkTable(a);
    const tb = await mkTable(b);
    expect(ta.token.length).toBeGreaterThanOrEqual(22);
    expect(ta.token).not.toBe(tb.token);
    expect((await admin.from("tables").insert({ venue_id: a, name: "dup", number: 1 })).error).not.toBeNull();
    // sto drugog lokala
    expect((await mkOrder(a, tb.id)).error).not.toBeNull();
    expect((await mkOrder(a, ta.id, { note: "x".repeat(201) })).error).not.toBeNull();
    const o = (await mkOrder(a, ta.id)).data!;
    for (const quantity of [0, 21]) {
      const r = await admin.from("order_items").insert({ order_id: o.id, name_snapshot: "x", price_snapshot: 1, quantity });
      expect(r.error).not.toBeNull();
    }
    const longNote = await admin
      .from("order_items")
      .insert({ order_id: o.id, name_snapshot: "x", price_snapshot: 1, quantity: 1, note: "y".repeat(201) });
    expect(longNote.error).not.toBeNull();
    const badKind = await admin.from("service_requests").insert({ venue_id: a, table_id: ta.id, device_token: "device-token-1", kind: "bogus" as never });
    expect(badKind.error).not.toBeNull();
    const badStatus = await admin.from("orders").update({ status: "bogus" as never }).eq("id", o.id);
    expect(badStatus.error).not.toBeNull();
  });

  it("test_AS_057_daily_number_per_venue_and_staff_name_snapshot_survives_deletion", async () => {
    const a = await mkVenue();
    const b = await mkVenue();
    const ta = await mkTable(a);
    const tb = await mkTable(b);
    const o1 = (await mkOrder(a, ta.id)).data!;
    const o2 = (await mkOrder(a, ta.id)).data!;
    const ob = (await mkOrder(b, tb.id)).data!;
    expect(o2.daily_number).toBe(o1.daily_number + 1);
    expect(o1.daily_number).toBe(1);
    expect(ob.daily_number).toBe(1);

    const { id: staffId } = await userClient(a, "staff", "n");
    const upd = await admin.from("orders").update({ accepted_by: staffId, status: "accepted" }).eq("id", o1.id).select().single();
    expect(upd.data?.accepted_by_name).toBe("Ime n");
    await admin.auth.admin.deleteUser(staffId);
    const after = await admin.from("orders").select("accepted_by, accepted_by_name").eq("id", o1.id).single();
    expect(after.data?.accepted_by).toBeNull();
    expect(after.data?.accepted_by_name).toBe("Ime n");
    // drugi lokal netaknut
    const other = await admin.from("orders").select("daily_number").eq("id", ob.id).single();
    expect(other.data?.daily_number).toBe(1);
  });
});
