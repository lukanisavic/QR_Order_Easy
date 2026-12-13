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
  let ids: { cat: string; cat2: string; tbl: string; tbl2: string; ord: string; prod: string; oi: string; sr: string; staff: string; owner: string };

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
    const cat2 = (await admin.from("categories").insert({ venue_id: V, name: "Kat-prazna" }).select().single()).data!;
    const prod = await admin.from("products").insert({ venue_id: V, category_id: cat.id, name: "Pr", price: 3 }).select().single();
    expect(prod.error).toBeNull();
    const tbl = (await admin.from("tables").insert({ venue_id: V, name: "Sto", number: 1 }).select().single()).data!;
    const tbl2 = (await admin.from("tables").insert({ venue_id: V, name: "Sto2", number: 2 }).select().single()).data!;
    const ord = (await admin.from("orders").insert({ venue_id: V, table_id: tbl.id, device_token: "device-f114x" }).select().single()).data!;
    const oi = await admin.from("order_items").insert({ order_id: ord.id, name_snapshot: "Kafa", price_snapshot: 2, quantity: 1 }).select().single();
    expect(oi.error).toBeNull();
    const sr = await admin.from("service_requests").insert({ venue_id: V, table_id: tbl.id, device_token: "device-f114x", kind: "waiter" }).select().single();
    expect(sr.error).toBeNull();
    ids = {
      cat: cat.id, cat2: cat2.id, tbl: tbl.id, tbl2: tbl2.id, ord: ord.id,
      prod: prod.data!.id, oi: oi.data!.id, sr: sr.data!.id, staff: userIds[1], owner: userIds[0],
    };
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
      expect(r.error, `select ${t}`).toBeNull();
      out[t] = (r.data ?? []).length;
    }
    return out;
  }

  // Pisanje je odbijeno ako vrati grešku ILI uspije bez ijednog reda. Stvarno stanje se uvijek provjerava preko admina.
  const denied = (r: { error: unknown; data?: unknown }) => r.error !== null || ((r.data as unknown[] | null) ?? []).length === 0;
  const insertDenied = (r: { error: unknown }) => r.error !== null;

  async function snapshot() {
    const out: Record<string, unknown> = {};
    for (const t of ["categories", "products", "tables", "orders", "service_requests"] as const) {
      const r = await admin.from(t).select("*").eq("venue_id", V).order("id");
      expect(r.error).toBeNull();
      out[t] = r.data;
    }
    const oi = await admin.from("order_items").select("*").eq("order_id", ids.ord).order("id");
    expect(oi.error).toBeNull();
    out.order_items = oi.data;
    const pr = await admin.from("profiles").select("*").eq("venue_id", V).order("id");
    expect(pr.error).toBeNull();
    out.profiles = pr.data;
    const ve = await admin.from("venues").select("*").eq("id", V).single();
    expect(ve.error).toBeNull();
    out.venue = ve.data;
    return out;
  }

  it("test_AS_029_positive_control_active_venue_owner_and_staff_see_all_tables", async () => {
    await setStatus("active");
    for (const c of [owner, staff]) {
      const n = await rowCounts(c);
      for (const t of TABLES) expect(n[t], t).toBeGreaterThan(0);
    }
    expect((await owner.from("categories").update({ name: "Kat2" }).eq("id", ids.cat).select()).data).toHaveLength(1);
    // vlasnik čita profile osoblja svog lokala, osoblje samo svoj
    const op = await owner.from("profiles").select("id").eq("venue_id", V);
    expect(op.error).toBeNull();
    expect((op.data ?? []).map((r) => r.id).sort()).toEqual([ids.owner, ids.staff].sort());
    const sp = await staff.from("profiles").select("id").eq("venue_id", V);
    expect((sp.data ?? []).map((r) => r.id)).toEqual([ids.staff]);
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
      // vlasnik ne čita profile osoblja, ali svoj red i dalje čita (aplikacija ga treba)
      const op = await owner.from("profiles").select("id").eq("venue_id", V);
      expect(op.error).toBeNull();
      expect((op.data ?? []).map((r) => r.id), `${status} profiles`).toEqual([ids.owner]);
      const sp = await staff.from("profiles").select("id").eq("venue_id", V);
      expect(sp.error).toBeNull();
      expect((sp.data ?? []).map((r) => r.id)).toEqual([ids.staff]);

      const before = await snapshot();
      const dev = "device-f114y";
      // vlasnik: insert
      expect(insertDenied(await owner.from("categories").insert({ venue_id: V, name: "novo" })), "categories.insert").toBe(true);
      expect(insertDenied(await owner.from("tables").insert({ venue_id: V, name: "x", number: 9 })), "tables.insert").toBe(true);
      expect(insertDenied(await owner.from("products").insert({ venue_id: V, category_id: ids.cat, name: "novo", price: 1 })), "products.insert").toBe(true);
      expect(insertDenied(await owner.from("orders").insert({ venue_id: V, table_id: ids.tbl, device_token: dev })), "orders.insert").toBe(true);
      expect(insertDenied(await owner.from("order_items").insert({ order_id: ids.ord, name_snapshot: "x", price_snapshot: 1, quantity: 1 })), "order_items.insert").toBe(true);
      expect(insertDenied(await owner.from("service_requests").insert({ venue_id: V, table_id: ids.tbl, device_token: dev, kind: "waiter" })), "service_requests.insert").toBe(true);
      // vlasnik: update
      expect(denied(await owner.from("categories").update({ name: "hack" }).eq("id", ids.cat).select()), "categories.update").toBe(true);
      expect(denied(await owner.from("tables").update({ name: "hack" }).eq("id", ids.tbl).select()), "tables.update").toBe(true);
      expect(denied(await owner.from("products").update({ name: "hack" }).eq("id", ids.prod).select()), "products.update").toBe(true);
      expect(denied(await owner.from("orders").update({ note: "hack" }).eq("id", ids.ord).select()), "orders.update(owner)").toBe(true);
      expect(denied(await owner.from("order_items").update({ quantity: 5 }).eq("id", ids.oi).select()), "order_items.update").toBe(true);
      expect(denied(await owner.from("service_requests").update({ resolved_by_name: "hack" }).eq("id", ids.sr).select()), "service_requests.update(owner)").toBe(true);
      expect(denied(await owner.from("venues").update({ name: "hack" }).eq("id", V).select()), "venues.update").toBe(true);
      expect(denied(await owner.from("profiles").update({ display_name: "hack" }).eq("id", ids.staff).select()), "profiles.update(staff row)").toBe(true);
      // vlasnik: delete (prazne/nezavisne stavke, da FK ne bi sam zaustavio brisanje)
      expect(denied(await owner.from("categories").delete().eq("id", ids.cat2).select()), "categories.delete").toBe(true);
      expect(denied(await owner.from("tables").delete().eq("id", ids.tbl2).select()), "tables.delete").toBe(true);
      expect(denied(await owner.from("products").delete().eq("id", ids.prod).select()), "products.delete").toBe(true);
      expect(denied(await owner.from("order_items").delete().eq("id", ids.oi).select()), "order_items.delete").toBe(true);
      expect(denied(await owner.from("service_requests").delete().eq("id", ids.sr).select()), "service_requests.delete").toBe(true);
      expect(denied(await owner.from("orders").delete().eq("id", ids.ord).select()), "orders.delete").toBe(true);
      // osoblje: sve što smije dok je lokal aktivan
      expect(denied(await staff.from("orders").update({ status: "accepted" }).eq("id", ids.ord).select()), "orders.update(staff)").toBe(true);
      expect(denied(await staff.from("products").update({ name: "hack" }).eq("id", ids.prod).select()), "products.update(staff)").toBe(true);
      expect(denied(await staff.from("service_requests").update({ resolved_by_name: "hack" }).eq("id", ids.sr).select()), "service_requests.update(staff)").toBe(true);
      // stvarno stanje u bazi (admin) je nepromijenjeno
      expect(await snapshot(), `${status}: baza nepromijenjena`).toEqual(before);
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
