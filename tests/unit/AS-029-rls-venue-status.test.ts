// @vitest-environment node
// F114 (FU-2): RLS gleda status lokala. Vlasnik/zaposleni lokala koji nije trial/active ne vide i ne mijenjaju ništa kroz REST.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { retryNet } from "../helpers/retry";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
type Status = "pending" | "trial" | "active" | "disabled" | "rejected";
const TABLES = ["categories", "products", "tables", "orders", "order_items", "service_requests"] as const;

describe.skipIf(!have)("F114 status lokala u RLS-u (živa baza, prefiks test-)", () => {
  let admin: Client;
  const suffix = Date.now().toString(36);
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let V = "";
  let owner: Client;
  let staff: Client;
  let ids: { cat: string; tbl: string; ord: string };

  const mkUser = (...a: Parameters<typeof mkUserRaw>) => retryNet(() => mkUserRaw(...a));
  async function mkUserRaw(role: "owner" | "staff", tag: string) {
    const email = `test-f114-${tag}-${suffix}@example.invalid`;
    const password = `Pw-${suffix}-${tag}-Aa1!`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin
      .from("profiles")
      .insert({ id: data.user.id, role, username: `test.f114${tag}.${suffix}`.slice(0, 30), venue_id: V, display_name: tag });
    expect(ins.error).toBeNull();
    const c = createClient(url!, anonKey!, opts) as Client;
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }
  const setStatus = async (s: Status) => {
    const r = await admin.from("venues").update({ status: s }).eq("id", V);
    expect(r.error).toBeNull();
  };

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts) as Client;
    const v = await admin.from("venues").insert({ name: `test-f114 ${suffix}`, status: "active" }).select().single();
    if (v.error || !v.data) throw v.error;
    V = v.data.id;
    venueIds.push(V);
    owner = await mkUser("owner", "o");
    staff = await mkUser("staff", "s");
    const cat = (await admin.from("categories").insert({ venue_id: V, name: "Kat" }).select().single()).data!;
    await admin.from("products").insert({ venue_id: V, category_id: cat.id, name: "Pr", price: 3 });
    const tbl = (await admin.from("tables").insert({ venue_id: V, name: "Sto", number: 1 }).select().single()).data!;
    const ord = (await admin.from("orders").insert({ venue_id: V, table_id: tbl.id, device_token: "device-f114x" }).select().single()).data!;
    const oi = await admin.from("order_items").insert({ order_id: ord.id, name_snapshot: "Kafa", price_snapshot: 2, quantity: 1 });
    expect(oi.error).toBeNull();
    const sr = await admin.from("service_requests").insert({ venue_id: V, table_id: tbl.id, device_token: "device-f114x", kind: "waiter" });
    expect(sr.error).toBeNull();
    ids = { cat: cat.id, tbl: tbl.id, ord: ord.id };
  }, 90000);

  afterAll(async () => {
    if (!admin) return;
    for (const id of userIds) await admin.auth.admin.deleteUser(id);
    for (const id of venueIds) await admin.from("venues").delete().eq("id", id);
  });

  async function rowCounts(c: Client) {
    const out: Record<string, number> = {};
    for (const t of TABLES) {
      const r = await c.from(t).select("id");
      out[t] = r.error ? 0 : (r.data ?? []).length;
    }
    return out;
  }

  it("test_AS_029_positive_control_active_venue_owner_and_staff_see_all_tables", async () => {
    await setStatus("active");
    for (const c of [owner, staff]) {
      const n = await rowCounts(c);
      for (const t of TABLES) expect(n[t], t).toBeGreaterThan(0);
    }
    expect((await owner.from("categories").update({ name: "Kat2" }).eq("id", ids.cat).select()).data).toHaveLength(1);
  });

  for (const [id, status] of [
    ["AS_029", "pending"],
    ["AS_045", "rejected"],
    ["AS_039", "disabled"],
  ] as const) {
    it(`test_${id}_owner_and_staff_of_${status}_venue_get_nothing_through_rest_and_regain_access_when_active`, async () => {
      await setStatus(status);
      for (const c of [owner, staff]) {
        const n = await rowCounts(c);
        for (const t of TABLES) expect(n[t], `${status} ${t}`).toBe(0);
      }
      // pisanje: vlasnik ne može ni promijeniti ni dodati ni obrisati
      expect((await owner.from("categories").update({ name: "hack" }).eq("id", ids.cat).select()).data ?? []).toHaveLength(0);
      expect((await owner.from("categories").insert({ venue_id: V, name: "novo" })).error).not.toBeNull();
      expect((await owner.from("tables").insert({ venue_id: V, name: "x", number: 9 })).error).not.toBeNull();
      expect((await owner.from("orders").delete().eq("id", ids.ord).select()).data ?? []).toHaveLength(0);
      expect((await owner.from("venues").update({ name: "hack" }).eq("id", V).select()).data ?? []).toHaveLength(0);
      expect((await staff.from("orders").update({ status: "accepted" }).eq("id", ids.ord).select()).data ?? []).toHaveLength(0);
      const a = await admin.from("categories").select("name").eq("id", ids.cat).single();
      expect(a.data?.name).not.toBe("hack");
      expect((await admin.from("venues").select("name").eq("id", V).single()).data?.name).toBe(`test-f114 ${suffix}`);
      // vlasnik i dalje smije pročitati status svog lokala (aplikacija ga treba za preusmjeravanje)
      expect((await owner.from("venues").select("status").eq("id", V).single()).data?.status).toBe(status);
      // nazad na active: pristup se vraća
      await setStatus("active");
      for (const c of [owner, staff]) {
        const n2 = await rowCounts(c);
        for (const t of TABLES) expect(n2[t], `active again ${t}`).toBeGreaterThan(0);
      }
    });
  }

  it("test_AS_029_trial_venue_has_access", async () => {
    await setStatus("trial");
    const n = await rowCounts(owner);
    for (const t of TABLES) expect(n[t], t).toBeGreaterThan(0);
    await setStatus("active");
  });
});
