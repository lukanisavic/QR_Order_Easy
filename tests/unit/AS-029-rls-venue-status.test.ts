// @vitest-environment node
// F114 (FU-2): RLS gleda status lokala. Vlasnik/zaposleni lokala koji nije trial/active ne vide i ne mijenjaju ništa kroz REST.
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
const opts = liveOpts;
type Status = "pending" | "trial" | "active" | "disabled" | "rejected";
const TABLES = ["categories", "products", "tables", "orders", "order_items", "service_requests"] as const;

describe.skipIf(!have)("F114 status lokala u RLS-u (živa baza, prefiks test-)", () => {
  let admin: Client;
  const suffix = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let V = "";
  let owner: Client;
  let staff: Client;
  type Ids = { cat: string; cat2: string; tbl: string; tbl2: string; ord: string; prod: string; oi: string; sr: string; sr2: string; staff: string; owner: string; insNum: number };
  let ids: Ids;

  // Svaki red se pravi kroz admina. `n` razdvaja brojeve stolova između kompleta. Porudžbina je stara 36h
  // (drugi order_day), pa umetanje nove porudžbine ne može pasti na 23505 (daily_number) nego samo na RLS.
  async function seed(n: number): Promise<Ids> {
    const cat = (await admin.from("categories").insert({ venue_id: V, name: `Kat${n}` }).select().single().throwOnError()).data!;
    const cat2 = (await admin.from("categories").insert({ venue_id: V, name: `Kat-prazna${n}` }).select().single().throwOnError()).data!;
    const prod = await admin.from("products").insert({ venue_id: V, category_id: cat.id, name: "Pr", price: 3 }).select().single();
    expect(prod.error).toBeNull();
    const tbl = (await admin.from("tables").insert({ venue_id: V, name: "Sto", number: 1 + n * 10 }).select().single().throwOnError()).data!;
    const tbl2 = (await admin.from("tables").insert({ venue_id: V, name: "Sto2", number: 2 + n * 10 }).select().single().throwOnError()).data!;
    const old = new Date(Date.now() - 36 * 3600 * 1000).toISOString();
    const ord = (await admin.from("orders").insert({ venue_id: V, table_id: tbl.id, device_token: "device-f114x", created_at: old }).select().single().throwOnError()).data!;
    const oi = await admin.from("order_items").insert({ order_id: ord.id, name_snapshot: "Kafa", price_snapshot: 2, quantity: 1 }).select().single();
    expect(oi.error).toBeNull();
    const sr = await admin.from("service_requests").insert({ venue_id: V, table_id: tbl.id, device_token: "device-f114x", kind: "waiter" }).select().single();
    expect(sr.error).toBeNull();
    const sr2 = await admin.from("service_requests").insert({ venue_id: V, table_id: tbl.id, device_token: "device-f114z", kind: "pay_cash" }).select().single();
    expect(sr2.error).toBeNull();
    return {
      cat: cat.id, cat2: cat2.id, tbl: tbl.id, tbl2: tbl2.id, ord: ord.id,
      prod: prod.data!.id, oi: oi.data!.id, sr: sr.data!.id, sr2: sr2.data!.id, staff: "", owner: "", insNum: 9 + n * 10,
    };
  }

  const mkUser = (...a: Parameters<typeof mkUserRaw>) => retryNet(() => mkUserRaw(...a));
  async function mkUserRaw(role: "owner" | "staff", tag: string) {
    const email = `test-f114-${tag}-${suffix}@example.invalid`;
    const password = randomPassword();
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
    ids = await seed(0);
    ids.staff = userIds[1];
    ids.owner = userIds[0];
  }, 90000);

  afterAll(async () => {
    if (!admin) return;
    await loudCleanup(async (step) => {
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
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

  // Strogo: pisanje je odbijeno SAMO ako je to RLS (42501) ili je upit prošao bez greške i pogodio 0 redova.
  // Svaka druga greška (23505, FK, okidač...) NE računa se kao odbijanje, da ne bi maskirala uklonjenu politiku.
  type R = { error: { code?: string; message?: string } | null; data?: unknown };
  const rows = (r: R) => ((r.data as unknown[] | null) ?? []).length;
  const denied = (r: R) => (r.error ? r.error.code === "42501" : rows(r) === 0);
  // INSERT bez RETURNING: WITH CHECK mora odbiti sa 42501 (nema nikakvog "bez greške").
  const insertDenied = (r: R) => r.error?.code === "42501";
  const why = (l: string, r: R) => `${l}: ${r.error ? `${r.error.code} ${r.error.message}` : `bez greške, redova=${rows(r)}`}`;

  type Probe = { label: string; kind: "insert" | "write"; as: "owner" | "staff"; run: (i: Ids) => PromiseLike<R> };
  const probes: Probe[] = [
    { label: "categories.insert", kind: "insert", as: "owner", run: () => owner.from("categories").insert({ venue_id: V, name: "novo" }) },
    { label: "tables.insert", kind: "insert", as: "owner", run: (i) => owner.from("tables").insert({ venue_id: V, name: "x", number: i.insNum }) },
    { label: "products.insert", kind: "insert", as: "owner", run: (i) => owner.from("products").insert({ venue_id: V, category_id: i.cat, name: "novo", price: 1 }) },
    { label: "orders.insert", kind: "insert", as: "owner", run: (i) => owner.from("orders").insert({ venue_id: V, table_id: i.tbl, device_token: "device-f114y" }) },
    { label: "order_items.insert", kind: "insert", as: "owner", run: (i) => owner.from("order_items").insert({ order_id: i.ord, name_snapshot: "x", price_snapshot: 1, quantity: 1 }) },
    { label: "service_requests.insert", kind: "insert", as: "owner", run: (i) => owner.from("service_requests").insert({ venue_id: V, table_id: i.tbl, device_token: "device-f114y", kind: "waiter" }) },
    { label: "categories.update", kind: "write", as: "owner", run: (i) => owner.from("categories").update({ name: "hack" }).eq("id", i.cat).select() },
    { label: "tables.update", kind: "write", as: "owner", run: (i) => owner.from("tables").update({ name: "hack" }).eq("id", i.tbl).select() },
    { label: "products.update", kind: "write", as: "owner", run: (i) => owner.from("products").update({ name: "hack" }).eq("id", i.prod).select() },
    { label: "orders.update(owner)", kind: "write", as: "owner", run: (i) => owner.from("orders").update({ status: "accepted" }).eq("id", i.ord).select() },
    { label: "order_items.update", kind: "write", as: "owner", run: (i) => owner.from("order_items").update({ quantity: 5 }).eq("id", i.oi).select() },
    { label: "service_requests.update(owner)", kind: "write", as: "owner", run: (i) => owner.from("service_requests").update({ resolved_at: new Date().toISOString() }).eq("id", i.sr).select() },
    { label: "venues.update", kind: "write", as: "owner", run: () => owner.from("venues").update({ name: "hack" }).eq("id", V).select() },
    { label: "orders.update(staff)", kind: "write", as: "staff", run: (i) => staff.from("orders").update({ status: "preparing" }).eq("id", i.ord).select() },
    { label: "products.update(staff)", kind: "write", as: "staff", run: (i) => staff.from("products").update({ is_unavailable: true }).eq("id", i.prod).select() },
    { label: "service_requests.update(staff)", kind: "write", as: "staff", run: (i) => staff.from("service_requests").update({ resolved_at: new Date().toISOString() }).eq("id", i.sr2).select() },
    // brisanja posljednja (prazne/nezavisne stavke, da FK ne bi sam zaustavio brisanje)
    { label: "categories.delete", kind: "write", as: "owner", run: (i) => owner.from("categories").delete().eq("id", i.cat2).select() },
    { label: "tables.delete", kind: "write", as: "owner", run: (i) => owner.from("tables").delete().eq("id", i.tbl2).select() },
    { label: "products.delete", kind: "write", as: "owner", run: (i) => owner.from("products").delete().eq("id", i.prod).select() },
    { label: "order_items.delete", kind: "write", as: "owner", run: (i) => owner.from("order_items").delete().eq("id", i.oi).select() },
    { label: "service_requests.delete", kind: "write", as: "owner", run: (i) => owner.from("service_requests").delete().eq("id", i.sr).select() },
    { label: "orders.delete", kind: "write", as: "owner", run: (i) => owner.from("orders").delete().eq("id", i.ord).select() },
  ];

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

  it("test_AS_029_positive_control_active_venue_every_write_probe_succeeds", async () => {
    // Dokaz da svaki upis iz matrice MOŽE uspjeti (inače bi "odbijeno" moglo značiti i "probe je pokvaren").
    await setStatus("active");
    const own = await seed(1);
    own.staff = ids.staff;
    own.owner = ids.owner;
    for (const p of probes) {
      const r = await p.run(own);
      expect(r.error, why(p.label, r)).toBeNull();
      if (p.kind === "write") expect(rows(r), why(p.label, r)).toBe(1);
    }
    // vlasnik i dalje ne mijenja tuđi profil ni na aktivnom lokalu (RLS), pa nije dio matrice
    expect(rows(await owner.from("profiles").update({ display_name: "x" }).eq("id", ids.staff).select())).toBe(0);
    await setStatus("active");
  }, 120000);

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
      for (const p of probes) {
        const r = await p.run(ids);
        expect(p.kind === "insert" ? insertDenied(r) : denied(r), why(p.label, r)).toBe(true);
      }
      // vlasnik nikad ne mijenja tuđi profil (profiles_update: samo vlastiti red), pa ovo nije provjera venue_is_live
      expect(denied(await owner.from("profiles").update({ display_name: "hack" }).eq("id", ids.staff).select()), "profiles.update(staff row)").toBe(true);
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
