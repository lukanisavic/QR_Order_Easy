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

describe.skipIf(!have)("AS-058 lokal A ne mijenja meni lokala B (živa baza)", () => {
  const anon = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
  const admin = createClient((url ?? "http://localhost:54321"), (secret ?? "missing"), opts);
  const suffix = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];

  const mkVenue = (...a: Parameters<typeof mkVenueRaw>) => retryNet(() => mkVenueRaw(...a));
  async function mkVenueRaw() {
    const { data, error } = await admin.from("venues").insert({ name: `test-f009 ${suffix}`, status: "active" }).select().single();
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id;
  }
  const mkCat = (...a: Parameters<typeof mkCatRaw>) => retryNet(() => mkCatRaw(...a));
  async function mkCatRaw(venue_id: string, name = "Pića", position = 0) {
    return admin.from("categories").insert({ venue_id, name, position }).select().single();
  }
  const mkProd = (...a: Parameters<typeof mkProdRaw>) => retryNet(() => mkProdRaw(...a));
  async function mkProdRaw(venue_id: string, category_id: string, extra: Record<string, unknown> = {}) {
    return admin
      .from("products")
      .insert({ venue_id, category_id, name: "Kafa", price: 2.5, ...extra })
      .select()
      .single();
  }
  const ownerClient = (...a: Parameters<typeof ownerClientRaw>) => retryNet(() => ownerClientRaw(...a));
  async function ownerClientRaw(venue_id: string, tag: string) {
    const email = `test-f009-${tag}-${suffix}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin
      .from("profiles")
      .insert({ id: data.user.id, role: "owner", username: `f9${tag}.${suffix}`, venue_id });
    expect(ins.error).toBeNull();
    const c = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
    const si = await c.auth.signInWithPassword({ email, password });
    expect(si.error).toBeNull();
    return c;
  }

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  });

  it("test_AS_058_anon_and_other_venue_owner_cannot_modify_or_delete_menu", async () => {
    const a = await mkVenue();
    const b = await mkVenue();
    const cat = (await mkCat(b)).data!;
    const prod = (await mkProd(b, cat.id)).data!;
    const ownerA = await ownerClient(a, "a");
    // pozitivna kontrola (F200): vlasnik aktivnog lokala A mijenja svoj meni, pa odbijanja ispod nisu prazna
    const catA = (await mkCat(a)).data!;
    expect((await ownerA.from("categories").update({ name: "Moja" }).eq("id", catA.id).select()).data).toHaveLength(1);

    for (const client of [anon, ownerA]) {
      const upC = await client.from("categories").update({ name: "Hack" }).eq("id", cat.id).select();
      expect(upC.data ?? []).toHaveLength(0);
      const upP = await client.from("products").update({ price: 0.01 }).eq("id", prod.id).select();
      expect(upP.data ?? []).toHaveLength(0);
      const delP = await client.from("products").delete().eq("id", prod.id).select();
      expect(delP.data ?? []).toHaveLength(0);
      const delC = await client.from("categories").delete().eq("id", cat.id).select();
      expect(delC.data ?? []).toHaveLength(0);
      const insC = await client.from("categories").insert({ venue_id: b, name: "Hack" });
      expect(insC.error).not.toBeNull();
      const insP = await client
        .from("products")
        .insert({ venue_id: b, category_id: cat.id, name: "Hack", price: 1 });
      expect(insP.error).not.toBeNull();
    }
    // podaci lokala B nepromijenjeni
    const c2 = await admin.from("categories").select("name").eq("id", cat.id).single();
    const p2 = await admin.from("products").select("name, price").eq("id", prod.id).single();
    expect(c2.data?.name).toBe("Pića");
    expect(Number(p2.data?.price)).toBe(2.5);
  });

  it("test_AS_058_anon_cannot_read_menu", async () => {
    const v = await mkVenue();
    const cat = (await mkCat(v)).data!;
    await mkProd(v, cat.id);
    // pozitivna kontrola (F200): redovi postoje u aktivnom lokalu, prazan rezultat za anon dolazi od zaštite
    expect((await admin.from("categories").select("id").eq("venue_id", v)).data).toHaveLength(1);
    expect((await admin.from("products").select("id").eq("venue_id", v)).data).toHaveLength(1);
    expect((await anon.from("categories").select("*")).data ?? []).toHaveLength(0);
    expect((await anon.from("products").select("*")).data ?? []).toHaveLength(0);
  });

  it("test_AS_058_invalid_input_rejected", async () => {
    const v = await mkVenue();
    const cat = (await mkCat(v)).data!;
    expect((await mkProd(v, cat.id, { price: 0 })).error).not.toBeNull();
    expect((await mkProd(v, cat.id, { price: -1 })).error).not.toBeNull();
    expect((await mkProd(v, cat.id, { name: "  " })).error).not.toBeNull();
    expect((await mkCat(v, "  ")).error).not.toBeNull();
    expect((await mkCat(v, "X", -1)).error).not.toBeNull();
    expect((await mkProd(v, crypto.randomUUID())).error).not.toBeNull();
    // proizvod ne može biti u kategoriji drugog lokala
    const other = await mkVenue();
    expect((await mkProd(other, cat.id)).error).not.toBeNull();
    const ok = (await mkProd(v, cat.id, { price: 12.345 })).data!;
    expect(Number(ok.price)).toBe(12.35);
    expect(ok.is_hidden).toBe(false);
    expect(ok.is_unavailable).toBe(false);
  });

  it("test_AS_058_deleting_category_cascades_only_its_products", async () => {
    const v = await mkVenue();
    const w = await mkVenue();
    const c1 = (await mkCat(v, "A")).data!;
    const c2 = (await mkCat(v, "B")).data!;
    const cw = (await mkCat(w, "W")).data!;
    await mkProd(v, c1.id);
    await mkProd(v, c1.id);
    await mkProd(v, c2.id);
    await mkProd(w, cw.id);
    expect((await admin.from("categories").delete().eq("id", c1.id)).error).toBeNull();
    expect((await admin.from("products").select("id").eq("category_id", c1.id)).data).toHaveLength(0);
    expect((await admin.from("products").select("id").eq("category_id", c2.id)).data).toHaveLength(1);
    expect((await admin.from("products").select("id").eq("venue_id", w)).data).toHaveLength(1);
  });
});
