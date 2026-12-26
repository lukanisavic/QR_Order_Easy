// @vitest-environment node
// F012: konsolidovani test izolacije podataka sa dva lokala, vlasnicima, zaposlenima i pravim superadminom (stvarni JWT).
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

describe.skipIf(!have)("F012 izolacija podataka (živa baza, prefiks test-)", () => {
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
  let staffB: Client;
  let superC: Client;
  let ids: Record<"A" | "B", { cat: string; prod: string; tbl: string; ord: string }>;
  let staffAId = "";
  let ownerBId = "";

  const mkVenue = (...a: Parameters<typeof mkVenueRaw>) => retryNet(() => mkVenueRaw(...a));
  async function mkVenueRaw(tag: string) {
    const { data, error } = await admin.from("venues").insert({ name: `test-f012 ${tag} ${suffix}`, status: "active" }).select().single();
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  const mkUser = (...a: Parameters<typeof mkUserRaw>) => retryNet(() => mkUserRaw(...a));
  async function mkUserRaw(venue_id: string | null, role: "owner" | "staff" | "superadmin", tag: string) {
    const email = `test-f012-${tag}-${suffix}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin
      .from("profiles")
      .insert({ id: data.user.id, role, username: `test.f12${tag}.${suffix}`.slice(0, 30), venue_id, display_name: `Ime ${tag}` });
    expect(ins.error).toBeNull();
    const c = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
    const si = await c.auth.signInWithPassword({ email, password });
    expect(si.error).toBeNull();
    return { client: c as Client, id: data.user.id };
  }
  const seed = (...a: Parameters<typeof seedRaw>) => retryNet(() => seedRaw(...a));
  async function seedRaw(venue: string, tag: string) {
    const cat = (await admin.from("categories").insert({ venue_id: venue, name: `Kat ${tag}` }).select().single().throwOnError()).data!;
    const prod = (
      await admin.from("products").insert({ venue_id: venue, category_id: cat.id, name: `Pr ${tag}`, price: 3 }).select().single().throwOnError()
    ).data!;
    const tbl = (await admin.from("tables").insert({ venue_id: venue, name: `Sto ${tag}`, number: 1 }).select().single().throwOnError()).data!;
    const ord = (
      await admin.from("orders").insert({ venue_id: venue, table_id: tbl.id, device_token: `device-${tag}` }).select().single().throwOnError()
    ).data!;
    await admin.from("order_items").insert({ order_id: ord.id, name_snapshot: "Kafa", price_snapshot: 2, quantity: 1 }).throwOnError();
    return { cat: cat.id as string, prod: prod.id as string, tbl: tbl.id as string, ord: ord.id as string };
  }

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    ownerA = (await mkUser(A, "owner", "oa")).client;
    const sa = await mkUser(A, "staff", "sa");
    staffA = sa.client;
    staffAId = sa.id;
    const ob = await mkUser(B, "owner", "ob");
    ownerB = ob.client;
    ownerBId = ob.id;
    staffB = (await mkUser(B, "staff", "sb")).client;
    superC = (await mkUser(null, "superadmin", "su")).client;
    ids = { A: await seed(A, "A"), B: await seed(B, "B") };
  }, 90000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  });

  it("test_AS_057_owner_A_cannot_read_or_change_orders_of_B", async () => {
    expect(((await ownerA.from("orders").select("id")).data ?? []).map((r) => r.id)).toEqual([ids.A.ord]);
    expect((await ownerA.from("orders").select("*").eq("id", ids.B.ord)).data ?? []).toHaveLength(0);
    const items = await ownerA.from("order_items").select("order_id");
    expect((items.data ?? []).every((r) => r.order_id === ids.A.ord)).toBe(true);
    const up = await ownerA.from("orders").update({ status: "rejected" }).eq("id", ids.B.ord).select();
    expect(up.data ?? []).toHaveLength(0);
    const del = await ownerA.from("orders").delete().eq("id", ids.B.ord).select();
    expect(del.data ?? []).toHaveLength(0);
    expect((await admin.from("orders").select("status").eq("id", ids.B.ord).single()).data?.status).toBe("pending");
  });

  it("test_AS_058_owner_A_cannot_modify_or_delete_products_or_categories_of_B", async () => {
    expect((await ownerA.from("products").update({ price: 99 }).eq("id", ids.B.prod).select()).data ?? []).toHaveLength(0);
    expect((await ownerA.from("products").delete().eq("id", ids.B.prod).select()).data ?? []).toHaveLength(0);
    expect((await ownerA.from("categories").update({ name: "hack" }).eq("id", ids.B.cat).select()).data ?? []).toHaveLength(0);
    expect((await ownerA.from("categories").delete().eq("id", ids.B.cat).select()).data ?? []).toHaveLength(0);
    const ins = await ownerA.from("products").insert({ venue_id: B, category_id: ids.B.cat, name: "x", price: 1 });
    expect(ins.error).not.toBeNull();
    expect(Number((await admin.from("products").select("price").eq("id", ids.B.prod).single()).data?.price)).toBe(3);
    expect((await admin.from("categories").select("name").eq("id", ids.B.cat).single()).data?.name).toBe("Kat B");
    // pozitivno: svoje može
    expect((await ownerA.from("products").update({ price: 4 }).eq("id", ids.A.prod).select()).data).toHaveLength(1);
  });

  it("test_AS_059_staff_of_each_venue_sees_only_own_orders_and_tables", async () => {
    for (const [client, own, other] of [
      [staffA, ids.A, ids.B],
      [staffB, ids.B, ids.A],
    ] as const) {
      expect(((await client.from("orders").select("id")).data ?? []).map((r) => r.id)).toEqual([own.ord]);
      expect(((await client.from("tables").select("id")).data ?? []).map((r) => r.id)).toEqual([own.tbl]);
      expect((await client.from("tables").select("id").eq("id", other.tbl)).data ?? []).toHaveLength(0);
      expect((await client.from("orders").update({ status: "accepted" }).eq("id", other.ord).select()).data ?? []).toHaveLength(0);
    }
  });

  it("test_AS_060_guest_anon_cannot_read_orders_or_items_even_by_known_id", async () => {
    // F155: strožije — kontrolni slučaj (servisni ključ vidi red) i izričita greška pristupa umjesto "prazno ili greška".
    // Anon nema privilegije nad tabelama, pa upit mora završiti greškom 42501, a ne tihim praznim odgovorom (mrežna greška ne prolazi).
    const denied = (r: { data: unknown; error: { code?: string } | null }) => {
      expect(r.error?.code).toBe("42501");
      expect(r.data).toBeNull();
    };
    for (const o of [ids.A.ord, ids.B.ord]) {
      expect((await admin.from("orders").select("id").eq("id", o)).data).toHaveLength(1);
      denied(await anon.from("orders").select("*").eq("id", o));
      denied(await anon.from("order_items").select("*").eq("order_id", o));
    }
    denied(await anon.from("orders").select("*"));
    // ni filtriranje po tuđem device_token-u ne otkriva ništa
    denied(await anon.from("orders").select("*").eq("device_token", "device-B"));
    denied(await anon.from("service_requests").select("*"));
  });

  it("test_AS_061_guest_anon_cannot_change_order_status_or_create_orders", async () => {
    const up = await anon.from("orders").update({ status: "accepted" }).eq("id", ids.A.ord).select();
    expect(up.error ?? (up.data ?? []).length === 0).toBeTruthy();
    expect((up.data ?? []).length).toBe(0);
    const del = await anon.from("orders").delete().eq("id", ids.A.ord).select();
    expect((del.data ?? []).length).toBe(0);
    const ins = await anon.from("orders").insert({ venue_id: A, table_id: ids.A.tbl, device_token: "x-device" });
    expect(ins.error).not.toBeNull();
    expect((await admin.from("orders").select("status").eq("id", ids.A.ord).single()).data?.status).toBe("pending");
  });

  it("test_AS_062_anon_cannot_read_profiles_staff_or_venues", async () => {
    for (const t of ["profiles", "venues", "categories", "products", "tables", "orders", "order_items", "service_requests"] as const) {
      expect((await anon.from(t).select("*")).data ?? []).toHaveLength(0);
    }
    expect((await anon.from("profiles").select("*").eq("id", staffAId)).data ?? []).toHaveLength(0);
    const ins = await anon.from("profiles").insert({ id: crypto.randomUUID(), role: "owner", username: "hacker1", venue_id: A });
    expect(ins.error).not.toBeNull();
    // prijavljeni: zaposleni vidi samo svoj profil, vlasnik samo svoj lokal
    expect(((await staffA.from("profiles").select("id")).data ?? []).map((r) => r.id)).toEqual([staffAId]);
    expect(((await ownerB.from("venues").select("id")).data ?? []).map((r) => r.id)).toEqual([B]);
    expect((await ownerA.from("profiles").select("id").eq("id", ownerBId)).data ?? []).toHaveLength(0);
  });

  it("test_AS_081_staff_cannot_change_price_name_category_or_delete_product", async () => {
    expect((await staffA.from("products").update({ price: 1 }).eq("id", ids.A.prod).select()).error).not.toBeNull();
    expect((await staffA.from("products").update({ name: "Hack" }).eq("id", ids.A.prod).select()).error).not.toBeNull();
    const cat2 = (await admin.from("categories").insert({ venue_id: A, name: "Druga" }).select().single()).data!;
    expect((await staffA.from("products").update({ category_id: cat2.id }).eq("id", ids.A.prod).select()).error).not.toBeNull();
    expect((await staffA.from("products").delete().eq("id", ids.A.prod).select()).data ?? []).toHaveLength(0);
    expect((await staffA.from("products").insert({ venue_id: A, category_id: ids.A.cat, name: "n", price: 1 })).error).not.toBeNull();
    const row = (await admin.from("products").select("name,category_id").eq("id", ids.A.prod).single()).data!;
    expect(row.name).toBe("Pr A");
    expect(row.category_id).toBe(ids.A.cat);
    // dozvoljeno samo is_unavailable, i to samo u svom lokalu
    expect((await staffA.from("products").update({ is_unavailable: true }).eq("id", ids.A.prod).select()).data).toHaveLength(1);
    expect((await staffA.from("products").update({ is_unavailable: true }).eq("id", ids.B.prod).select()).data ?? []).toHaveLength(0);
  });

  it("test_AS_062_real_superadmin_jwt_sees_both_venues_and_all_profiles", async () => {
    const v = ((await superC.from("venues").select("id")).data ?? []).map((r) => r.id);
    expect(v).toEqual(expect.arrayContaining([A, B]));
    const o = ((await superC.from("orders").select("id")).data ?? []).map((r) => r.id);
    expect(o).toEqual(expect.arrayContaining([ids.A.ord, ids.B.ord]));
    const p = ((await superC.from("profiles").select("id")).data ?? []).map((r) => r.id);
    expect(p).toEqual(expect.arrayContaining([staffAId, ownerBId]));
    // superadmin smije mijenjati status lokala (vlasnik ne smije)
    const st = await superC.from("venues").update({ status: "active" }).eq("id", B).select();
    expect(st.data).toHaveLength(1);
    expect((await ownerB.from("venues").update({ status: "disabled" }).eq("id", B).select()).error).not.toBeNull();
    await admin.from("venues").update({ status: "pending" }).eq("id", B);
  });

  it("failure_non_superadmin_cannot_create_venue_or_profile_or_change_role", async () => {
    expect((await ownerA.from("venues").insert({ name: "test-hack" })).error).not.toBeNull();
    expect((await staffA.from("profiles").update({ role: "owner" }).eq("id", staffAId).select()).error).not.toBeNull();
    expect((await ownerA.from("venues").delete().eq("id", A).select()).data ?? []).toHaveLength(0);
    expect((await staffA.from("orders").update({ note: "hack" }).eq("id", ids.A.ord).select()).error).not.toBeNull();
  });

  it("side_effect_other_venue_untouched_by_all_attempts", async () => {
    const b = (await admin.from("products").select("name,price,is_unavailable").eq("id", ids.B.prod).single()).data!;
    expect(b).toEqual({ name: "Pr B", price: 3, is_unavailable: false });
    expect((await admin.from("venues").select("status").eq("id", B).single()).data?.status).toBe("pending");
    expect((await admin.from("orders").select("status").eq("id", ids.B.ord).single()).data?.status).toBe("pending");
  });
});
