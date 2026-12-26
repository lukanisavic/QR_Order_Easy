// @vitest-environment node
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
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const opts = liveOpts;

describe.skipIf(!have)("F011 RLS politike (živa baza)", () => {
  const anon = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
  const admin = createClient((url ?? "http://localhost:54321"), (secret ?? "missing"), opts);
  const suffix = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "";
  let B = "";
  let ownerA: Client;
  let staffA: Client;
  let ownerB: Client;
  let catA = "";
  let catB = "";
  let prodA = "";
  let prodB = "";
  let orderA = "";
  let orderB = "";
  let tableB = "";
  let profileStaffAId = "";

  const mkVenue = (...a: Parameters<typeof mkVenueRaw>) => retryNet(() => mkVenueRaw(...a));
  async function mkVenueRaw(tag: string) {
    const { data, error } = await admin.from("venues").insert({ name: `test-f011 ${tag} ${suffix}`, status: "active" }).select().single();
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id;
  }
  const mkUser = (...a: Parameters<typeof mkUserRaw>) => retryNet(() => mkUserRaw(...a));
  async function mkUserRaw(venue_id: string, role: "owner" | "staff", tag: string) {
    const email = `test-f011-${tag}-${suffix}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin
      .from("profiles")
      .insert({ id: data.user.id, role, username: `f11${tag}.${suffix}`, venue_id, display_name: `Ime ${tag}` });
    expect(ins.error).toBeNull();
    const c = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
    const si = await c.auth.signInWithPassword({ email, password });
    expect(si.error).toBeNull();
    return { client: c, id: data.user.id };
  }
  const seed = (...a: Parameters<typeof seedRaw>) => retryNet(() => seedRaw(...a));
  async function seedRaw(venue: string, tag: string) {
    const cat = (await admin.from("categories").insert({ venue_id: venue, name: `Kat ${tag}` }).select().single().throwOnError()).data!;
    const prod = (
      await admin.from("products").insert({ venue_id: venue, category_id: cat.id, name: `Pr ${tag}`, price: 3 }).select().single().throwOnError()
    ).data!;
    const tbl = (await admin.from("tables").insert({ venue_id: venue, name: `Sto ${tag}`, number: 1 }).select().single().throwOnError()).data!;
    const ord = (
      await admin.from("orders").insert({ venue_id: venue, table_id: tbl.id, device_token: "device-token-1" }).select().single().throwOnError()
    ).data!;
    const it = await admin.from("order_items").insert({ order_id: ord.id, name_snapshot: "Kafa", price_snapshot: 2, quantity: 1 });
    expect(it.error).toBeNull();
    return { cat: cat.id, prod: prod.id, tbl: tbl.id, ord: ord.id };
  }

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    const oa = await mkUser(A, "owner", "oa");
    ownerA = oa.client;
    const sa = await mkUser(A, "staff", "sa");
    staffA = sa.client;
    profileStaffAId = sa.id;
    ownerB = (await mkUser(B, "owner", "ob")).client;
    const sa1 = await seed(A, "A");
    const sb1 = await seed(B, "B");
    catA = sa1.cat;
    prodA = sa1.prod;
    orderA = sa1.ord;
    catB = sb1.cat;
    prodB = sb1.prod;
    orderB = sb1.ord;
    tableB = sb1.tbl;
  }, 60000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
    });
  });

  it("test_AS_057_owner_A_cannot_read_orders_of_B_but_reads_own", async () => {
    const own = await ownerA.from("orders").select("id");
    expect((own.data ?? []).map((r) => r.id)).toEqual([orderA]);
    const other = await ownerA.from("orders").select("*").eq("id", orderB);
    expect(other.data ?? []).toHaveLength(0);
    const items = await ownerA.from("order_items").select("order_id");
    expect((items.data ?? []).every((r) => r.order_id === orderA)).toBe(true);
    const up = await ownerA.from("orders").update({ status: "rejected" }).eq("id", orderB).select();
    expect(up.data ?? []).toHaveLength(0);
    expect((await admin.from("orders").select("status").eq("id", orderB).single()).data?.status).toBe("pending");
  });

  it("test_AS_058_owner_A_cannot_modify_or_delete_products_or_categories_of_B", async () => {
    const up = await ownerA.from("products").update({ price: 99 }).eq("id", prodB).select();
    expect(up.data ?? []).toHaveLength(0);
    const del = await ownerA.from("products").delete().eq("id", prodB).select();
    expect(del.data ?? []).toHaveLength(0);
    const cu = await ownerA.from("categories").update({ name: "hack" }).eq("id", catB).select();
    expect(cu.data ?? []).toHaveLength(0);
    const cd = await ownerA.from("categories").delete().eq("id", catB).select();
    expect(cd.data ?? []).toHaveLength(0);
    const ins = await ownerA.from("products").insert({ venue_id: B, category_id: catB, name: "x", price: 1 });
    expect(ins.error).not.toBeNull();
    // premještanje svog proizvoda u tuđi lokal: category_id iz B zadovoljava složeni FK, pa staje samo RLS WITH CHECK
    const mv = await ownerA.from("products").update({ venue_id: B, category_id: catB }).eq("id", prodA); // bez RETURNING: samo WITH CHECK odlučuje
    expect(mv.error?.code).toBe("42501");
    const moved = (await admin.from("products").select("venue_id,category_id").eq("id", prodA).single()).data!;
    expect(moved.venue_id).toBe(A);
    expect(moved.category_id).toBe(catA);
    const still = await admin.from("products").select("price").eq("id", prodB).single();
    expect(Number(still.data?.price)).toBe(3);
    expect((await admin.from("categories").select("name").eq("id", catB).single()).data?.name).toBe("Kat B");
    // pozitivno: svoje može
    const own = await ownerA.from("products").update({ price: 4 }).eq("id", prodA).select();
    expect(own.data).toHaveLength(1);
    const ownCat = await ownerA.from("categories").update({ name: "Nova" }).eq("id", catA).select();
    expect(ownCat.data).toHaveLength(1);
  });

  it("test_AS_059_staff_A_does_not_see_orders_or_tables_of_B", async () => {
    const o = await staffA.from("orders").select("id");
    expect((o.data ?? []).map((r) => r.id)).toEqual([orderA]);
    const t = await staffA.from("tables").select("id,venue_id");
    expect((t.data ?? []).length).toBeGreaterThan(0);
    expect((t.data ?? []).every((r) => r.venue_id === A)).toBe(true);
    expect((await staffA.from("tables").select("id").eq("id", tableB)).data ?? []).toHaveLength(0);
    // staff smije mijenjati tok statusa svoje porudžbine, ali ne tuđe
    const ok = await staffA.from("orders").update({ status: "accepted" }).eq("id", orderA).select();
    expect(ok.data).toHaveLength(1);
    const no = await staffA.from("orders").update({ status: "accepted" }).eq("id", orderB).select();
    expect(no.data ?? []).toHaveLength(0);
    const note = await staffA.from("orders").update({ note: "hack" }).eq("id", orderA).select();
    expect(note.error).not.toBeNull();
  });

  it("test_AS_062_anon_cannot_read_profiles_venues_or_any_table", async () => {
    for (const t of ["profiles", "venues", "categories", "products", "tables", "orders", "order_items", "service_requests"] as const) {
      const r = await anon.from(t).select("*");
      expect(r.data ?? []).toHaveLength(0);
    }
    const ins = await anon.from("profiles").insert({ id: crypto.randomUUID(), role: "owner", username: "hacker1", venue_id: A });
    expect(ins.error).not.toBeNull();
    // prijavljeni: staff ne vidi tuđe profile, vlasnik vidi samo svoj lokal
    const ps = await staffA.from("profiles").select("id");
    expect((ps.data ?? []).map((r) => r.id)).toEqual([profileStaffAId]);
    const po = await ownerA.from("profiles").select("venue_id");
    expect((po.data ?? []).every((r) => r.venue_id === A)).toBe(true);
    const vb = await ownerB.from("venues").select("id");
    expect((vb.data ?? []).map((r) => r.id)).toEqual([B]);
  });

  it("test_AS_081_staff_cannot_change_price_name_category_or_delete_product", async () => {
    const price = await staffA.from("products").update({ price: 1 }).eq("id", prodA).select();
    expect(price.error).not.toBeNull();
    const name = await staffA.from("products").update({ name: "Hack" }).eq("id", prodA).select();
    expect(name.error).not.toBeNull();
    const cat2 = (await admin.from("categories").insert({ venue_id: A, name: "Druga" }).select().single()).data!;
    const cat = await staffA.from("products").update({ category_id: cat2.id }).eq("id", prodA).select();
    expect(cat.error).not.toBeNull();
    const del = await staffA.from("products").delete().eq("id", prodA).select();
    expect(del.data ?? []).toHaveLength(0);
    const ins = await staffA.from("products").insert({ venue_id: A, category_id: catA, name: "n", price: 1 });
    expect(ins.error).not.toBeNull();
    const row = (await admin.from("products").select("name,price,category_id").eq("id", prodA).single()).data!;
    expect(row.name).toBe("Pr A");
    expect(row.category_id).toBe(catA);
    expect(Number((await admin.from("products").select("price").eq("id", prodA).single()).data?.price)).toBe(4);
    // dozvoljeno: nema trenutno
    const flag = await staffA.from("products").update({ is_unavailable: true }).eq("id", prodA).select();
    expect(flag.data).toHaveLength(1);
    expect((await admin.from("products").select("is_unavailable").eq("id", prodA).single()).data?.is_unavailable).toBe(true);
    // ne smije na tuđem lokalu
    const other = await staffA.from("products").update({ is_unavailable: true }).eq("id", prodB).select();
    expect(other.data ?? []).toHaveLength(0);
  });

  it("failure_owner_cannot_change_venue_status_or_own_role", async () => {
    const st = await ownerA.from("venues").update({ status: "trial" }).eq("id", A).select();
    expect(st.error).not.toBeNull();
    const name = await ownerA.from("venues").update({ name: `test-f011 A2 ${suffix}` }).eq("id", A).select();
    expect(name.data).toHaveLength(1);
    const role = await staffA.from("profiles").update({ role: "owner" }).eq("id", profileStaffAId).select();
    expect(role.error).not.toBeNull();
    const del = await ownerA.from("venues").delete().eq("id", A).select();
    expect(del.data ?? []).toHaveLength(0);
  });

  it("side_effect_other_venue_untouched", async () => {
    const b = (await admin.from("products").select("name,price,is_unavailable").eq("id", prodB).single()).data!;
    expect(b).toEqual({ name: "Pr B", price: 3, is_unavailable: false });
    expect((await admin.from("venues").select("status").eq("id", B).single()).data?.status).toBe("active");
  });
});
