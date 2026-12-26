// @vitest-environment node
// F115 (FU-3): živi testovi koji pokrivaju rupe u izolaciji iz M2-scrutiny.md. Svaka provjera
// završava ponovnim čitanjem preko admin klijenta, pa test pada ako se politika/okidač pokvari.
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

describe.skipIf(!have)("F115 rupe u RLS izolaciji (živa baza)", () => {
  const anon = createClient(url ?? "http://localhost:54321", anonKey ?? "missing", opts);
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const suffix = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "";
  let B = "";
  let ownerA: Client;
  let staffA: Client;
  let ownerAId = "";
  let staffAId = "";
  const a = { cat: "", tbl: "", prod: "", ord: "", catEmpty: "", tblEmpty: "", prodMove: "" };
  const b = { cat: "", tbl: "", ord: "", item: "", sr: "" };

  const mkVenue = (...a: Parameters<typeof mkVenueRaw>) => retryNet(() => mkVenueRaw(...a));
  async function mkVenueRaw(tag: string) {
    const { data, error } = await admin
      .from("venues")
      .insert({ name: `F115 ${tag} ${suffix}`, status: "active" })
      .select()
      .single();
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  const mkUser = (...a: Parameters<typeof mkUserRaw>) => retryNet(() => mkUserRaw(...a));
  async function mkUserRaw(venue_id: string, role: "owner" | "staff", tag: string) {
    const email = `test-f115-${tag}-${suffix}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin
      .from("profiles")
      .insert({ id: data.user.id, role, username: `f115${tag}.${suffix}`, venue_id, display_name: `Ime ${tag}` });
    expect(ins.error).toBeNull();
    const c = createClient(url ?? "http://localhost:54321", anonKey ?? "missing", opts);
    const si = await c.auth.signInWithPassword({ email, password });
    expect(si.error).toBeNull();
    return { client: c as Client, id: data.user.id };
  }
  async function must(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<{ id: string }> {
    const r = await p;
    if (r.error || !r.data) throw r.error ?? new Error("seed failed");
    return r.data as { id: string };
  }

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    const oa = await mkUser(A, "owner", "oa");
    ownerA = oa.client;
    ownerAId = oa.id;
    const sa = await mkUser(A, "staff", "sa");
    staffA = sa.client;
    staffAId = sa.id;
    a.cat = (await must(admin.from("categories").insert({ venue_id: A, name: "Kat A" }).select().single())).id;
    a.tbl = (await must(admin.from("tables").insert({ venue_id: A, name: "Sto A", number: 1 }).select().single())).id;
    a.prod = (
      await must(
        admin
          .from("products")
          .insert({ venue_id: A, category_id: a.cat, name: "Pr A", description: "opis", price: 3, position: 1 })
          .select()
          .single(),
      )
    ).id;
    // redovi bez zavisnih redova: FK ih ne može zaustaviti, pa premještanje spriječi samo RLS WITH CHECK
    a.catEmpty = (await must(admin.from("categories").insert({ venue_id: A, name: "Prazna kat A" }).select().single())).id;
    a.tblEmpty = (await must(admin.from("tables").insert({ venue_id: A, name: "Prazan sto A", number: 2 }).select().single())).id;
    a.prodMove = (
      await must(
        admin
          .from("products")
          .insert({ venue_id: A, category_id: a.cat, name: "Pr A2", description: "opis", price: 4, position: 2 })
          .select()
          .single(),
      )
    ).id;
    a.ord = (
      await must(admin.from("orders").insert({ venue_id: A, table_id: a.tbl, device_token: "device-token-1" }).select().single())
    ).id;
    await must(admin.from("order_items").insert({ order_id: a.ord, name_snapshot: "Kafa A", price_snapshot: 2, quantity: 1 }).select().single());
    await must(admin.from("service_requests").insert({ venue_id: A, table_id: a.tbl, device_token: "device-token-1", kind: "waiter" }).select().single());
    b.cat = (await must(admin.from("categories").insert({ venue_id: B, name: "Kat B" }).select().single())).id;
    b.tbl = (await must(admin.from("tables").insert({ venue_id: B, name: "Sto B", number: 1 }).select().single())).id;
    b.ord = (
      await must(admin.from("orders").insert({ venue_id: B, table_id: b.tbl, device_token: "device-token-1" }).select().single())
    ).id;
    b.item = (
      await must(admin.from("order_items").insert({ order_id: b.ord, name_snapshot: "Kafa B", price_snapshot: 2, quantity: 1 }).select().single())
    ).id;
    b.sr = (
      await must(admin.from("service_requests").insert({ venue_id: B, table_id: b.tbl, device_token: "device-token-1", kind: "waiter" }).select().single())
    ).id;
  }, 60000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  });

  // Bez .select() (RETURNING): inače bi i SELECT politika odbila novi red pa test ne bi dokazivao WITH CHECK.
  // Svaki test ispod pogađa tačno jednu politiku (WITH CHECK): red nema zavisnih redova, pa FK ne smeta.
  it("test_AS_058_owner_A_cannot_move_own_empty_category_into_venue_B", async () => {
    const mv = await ownerA.from("categories").update({ venue_id: B }).eq("id", a.catEmpty);
    expect(mv.error?.code).toBe("42501");
    expect((await admin.from("categories").select("venue_id").eq("id", a.catEmpty).single()).data?.venue_id).toBe(A);
    // pozitivna kontrola: izmjena u svom lokalu radi (test nije prazan)
    expect((await ownerA.from("categories").update({ name: "Nova A" }).eq("id", a.catEmpty).select()).data).toHaveLength(1);
  });

  it("test_AS_058_owner_A_cannot_move_own_empty_table_into_venue_B", async () => {
    const mv = await ownerA.from("tables").update({ venue_id: B }).eq("id", a.tblEmpty);
    expect(mv.error?.code).toBe("42501");
    expect((await admin.from("tables").select("venue_id").eq("id", a.tblEmpty).single()).data?.venue_id).toBe(A);
    expect((await ownerA.from("tables").update({ name: "Novi sto A" }).eq("id", a.tblEmpty).select()).data).toHaveLength(1);
  });

  it("test_AS_058_owner_A_cannot_move_own_product_into_venue_B_with_B_category", async () => {
    // category_id iz lokala B zadovoljava složeni FK (category_id, venue_id), pa samo RLS WITH CHECK preostaje
    const mv = await ownerA.from("products").update({ venue_id: B, category_id: b.cat }).eq("id", a.prodMove);
    expect(mv.error?.code).toBe("42501");
    const row = (await admin.from("products").select("venue_id,category_id").eq("id", a.prodMove).single()).data!;
    expect(row.venue_id).toBe(A);
    expect(row.category_id).toBe(a.cat);
    expect((await ownerA.from("products").update({ price: 5 }).eq("id", a.prodMove).select()).data).toHaveLength(1);
  });

  it("test_AS_058_owner_A_cannot_insert_category_or_table_into_venue_B", async () => {
    const cat = await ownerA.from("categories").insert({ venue_id: B, name: "Hack" }).select();
    expect(cat.error).not.toBeNull();
    const tbl = await ownerA.from("tables").insert({ venue_id: B, name: "Hack", number: 77 }).select();
    expect(tbl.error).not.toBeNull();
    expect((await admin.from("categories").select("id").eq("venue_id", B).eq("name", "Hack")).data).toHaveLength(0);
    expect((await admin.from("tables").select("id").eq("venue_id", B).eq("number", 77)).data).toHaveLength(0);
    // pozitivna kontrola: u svoj lokal smije
    expect((await ownerA.from("categories").insert({ venue_id: A, name: "Druga A" }).select()).error).toBeNull();
  });

  it("test_AS_057_owner_A_cannot_insert_order_or_service_request_into_venue_B", async () => {
    const ord = await ownerA.from("orders").insert({ venue_id: B, table_id: b.tbl, device_token: "device-token-1" }).select();
    expect(ord.error).not.toBeNull();
    const sr = await ownerA
      .from("service_requests")
      .insert({ venue_id: B, table_id: b.tbl, device_token: "device-token-1", kind: "bill" })
      .select();
    expect(sr.error).not.toBeNull();
    const item = await ownerA.from("order_items").insert({ order_id: b.ord, name_snapshot: "Hack", price_snapshot: 1, quantity: 1 }).select();
    expect(item.error).not.toBeNull();
    expect((await admin.from("orders").select("id").eq("venue_id", B)).data).toHaveLength(1);
    expect((await admin.from("service_requests").select("id").eq("venue_id", B)).data).toHaveLength(1);
    expect((await admin.from("order_items").select("id").eq("order_id", b.ord)).data).toHaveLength(1);
  });

  it("test_AS_059_staff_A_cannot_read_order_items_or_service_requests_of_venue_B", async () => {
    // pozitivna kontrola: svoj lokal vidi (bez toga bi prazan rezultat bio besmislen)
    const ownItems = await staffA.from("order_items").select("order_id");
    expect((ownItems.data ?? []).map((r) => r.order_id)).toEqual([a.ord]);
    const ownSr = await staffA.from("service_requests").select("venue_id");
    expect((ownSr.data ?? []).map((r) => r.venue_id)).toEqual([A]);
    expect((await staffA.from("order_items").select("id").eq("id", b.item)).data ?? []).toHaveLength(0);
    expect((await staffA.from("service_requests").select("id").eq("id", b.sr)).data ?? []).toHaveLength(0);
    expect((await anon.from("order_items").select("id").eq("id", b.item)).data ?? []).toHaveLength(0);
  });

  it("test_AS_059_staff_A_cannot_change_own_profile_venue_id_or_username", async () => {
    const mv = await staffA.from("profiles").update({ venue_id: B }).eq("id", staffAId).select();
    expect(mv.error).not.toBeNull();
    const un = await staffA.from("profiles").update({ username: `hack.${suffix}` }).eq("id", staffAId).select();
    expect(un.error).not.toBeNull();
    const row = (await admin.from("profiles").select("venue_id,username").eq("id", staffAId).single()).data!;
    expect(row.venue_id).toBe(A);
    expect(row.username).toBe(`f115sa.${suffix}`);
    // nakon pokušaja staff i dalje ne vidi porudžbine lokala B
    expect((await staffA.from("orders").select("id").eq("id", b.ord)).data ?? []).toHaveLength(0);
    // vlasnik isto ne može premjestiti sebe
    expect((await ownerA.from("profiles").update({ venue_id: B }).eq("id", ownerAId).select()).error).not.toBeNull();
    expect((await admin.from("profiles").select("venue_id").eq("id", ownerAId).single()).data?.venue_id).toBe(A);
    // F056: ni prikazni naziv zaposleni ne smije mijenjati (upisuje se u accepted_by_name); servisni ključ smije
    expect((await staffA.from("profiles").update({ display_name: "Novo ime" }).eq("id", staffAId).select()).error).not.toBeNull();
    expect((await admin.from("profiles").select("display_name").eq("id", staffAId).single()).data?.display_name).not.toBe("Novo ime");
  });

  it("test_AS_058_owner_cannot_change_trial_ends_at_or_paid_until", async () => {
    const before = (await admin.from("venues").select("trial_ends_at,paid_until").eq("id", A).single()).data!;
    const future = new Date(Date.now() + 400 * 86400000).toISOString();
    const t = await ownerA.from("venues").update({ trial_ends_at: future }).eq("id", A).select();
    expect(t.error).not.toBeNull();
    const p = await ownerA.from("venues").update({ paid_until: future }).eq("id", A).select();
    expect(p.error).not.toBeNull();
    const after = (await admin.from("venues").select("trial_ends_at,paid_until").eq("id", A).single()).data!;
    expect(after).toEqual(before);
    // pozitivna kontrola: naziv smije
    expect((await ownerA.from("venues").update({ name: `F115 A2 ${suffix}` }).eq("id", A).select()).data).toHaveLength(1);
  });

  it("test_AS_081_staff_cannot_change_description_is_hidden_or_position", async () => {
    for (const patch of [{ description: "hack" }, { is_hidden: true }, { position: 9 }, { price: 0.01 }]) {
      const r = await staffA.from("products").update(patch).eq("id", a.prod).select();
      expect(r.error, JSON.stringify(patch)).not.toBeNull();
    }
    const row = (await admin.from("products").select("description,is_hidden,position,price").eq("id", a.prod).single()).data!;
    expect(row.description).toBe("opis");
    expect(row.is_hidden).toBe(false);
    expect(row.position).toBe(1);
    expect(Number(row.price)).toBe(3);
    // pozitivna kontrola: "nema trenutno" smije
    expect((await staffA.from("products").update({ is_unavailable: true }).eq("id", a.prod).select()).data).toHaveLength(1);
  });

  it("test_AS_062_anon_is_denied_with_permission_error_not_network_error", async () => {
    const r = await anon.from("profiles").select("*");
    // revoke all: PostgREST vraća 42501 (permission denied), ne prazan rezultat zbog pogrešnog URL-a
    expect(r.error?.code).toBe("42501");
    const w = await anon.from("orders").insert({ venue_id: B, table_id: b.tbl, device_token: "device-token-1" });
    expect(w.error?.code).toBe("42501");
  });
});
