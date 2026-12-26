// @vitest-environment node
// F167 (M6 FU-4 g, h): vlasnik stvarno poziva server akcije osoblja (prava sesija, prava baza), i u tuđem lokalu;
// zaposleni smije promijeniti samo is_unavailable (dozvoljena lista), vlasnik sve ostalo svog proizvoda.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn(), captureMessage: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => h.client }));

import { resolveRequestAction, setProductUnavailableAction } from "@/app/osoblje/actions";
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

describe.skipIf(!have)("F167 vlasnik poziva akcije osoblja (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "";
  let ownerA: { client: Client; id: string }, ownerB: { client: Client; id: string }, staffA: { client: Client; id: string };
  let prodA = "", prodB = "", reqA = "", reqB = "", catA = "";

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () => admin.from("venues").insert({ name: `test-f167o ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string, tag: string, role: "owner" | "staff") {
    const email = `test-f167o-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin.from("profiles").insert({ id: data.user.id, role, username: `f167o${tag}.${sfx}`, venue_id, display_name: `Ime ${tag}` });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, liveOpts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return { client: c, id: data.user.id as string };
  }
  async function mkProduct(venue: string, category: string) {
    const r = await admin.from("products").insert({ venue_id: venue, category_id: category, name: "Espresso", description: "orig", price: 1.5, position: 1 }).select("id").single();
    expect(r.error).toBeNull();
    return r.data!.id as string;
  }
  async function mkRequest(venue: string, table: string) {
    const r = await admin.from("service_requests").insert({ venue_id: venue, table_id: table, device_token: "dev-f167o-aaaaaaaa", kind: "waiter" }).select("id").single();
    expect(r.error).toBeNull();
    return r.data!.id as string;
  }
  const prod = async (id: string) => (await admin.from("products").select("*").eq("id", id).single()).data!;
  const reqRow = async (id: string) => (await admin.from("service_requests").select("*").eq("id", id).single()).data!;

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    ownerA = await mkUser(A, "oa", "owner");
    ownerB = await mkUser(B, "ob", "owner");
    staffA = await mkUser(A, "sa", "staff");
    catA = (await admin.from("categories").insert({ venue_id: A, name: "Pića", position: 1 }).select("id").single().throwOnError()).data!.id;
    const catB = (await admin.from("categories").insert({ venue_id: B, name: "Pića", position: 1 }).select("id").single().throwOnError()).data!.id;
    prodA = await mkProduct(A, catA);
    prodB = await mkProduct(B, catB);
    const tA = (await admin.from("tables").insert({ venue_id: A, number: 1, name: "Sto A" }).select("id").single().throwOnError()).data!.id;
    const tB = (await admin.from("tables").insert({ venue_id: B, number: 1, name: "Sto B" }).select("id").single().throwOnError()).data!.id;
    reqA = await mkRequest(A, tA);
    reqB = await mkRequest(B, tB);
  }, 90_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) {
        for (const t of ["orders", "service_requests", "products", "tables", "categories"]) await step(admin.from(t).delete().eq("venue_id", v));
        await step(admin.from("profiles").delete().eq("venue_id", v));
      }
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_138_owner_marks_own_product_unavailable_and_available_again_through_the_staff_action", async () => {
    h.client = ownerA.client;
    expect(await setProductUnavailableAction(prodA, true)).toEqual({ ok: true, unavailable: true });
    expect((await prod(prodA)).is_unavailable).toBe(true);
    expect(await setProductUnavailableAction(prodA, false)).toEqual({ ok: true, unavailable: false });
    expect((await prod(prodA)).is_unavailable).toBe(false);
  }, 60_000);

  it("test_AS_138_owner_cannot_change_availability_of_a_product_in_another_venue", async () => {
    h.client = ownerA.client;
    expect(await setProductUnavailableAction(prodB, true)).toEqual({ ok: false, error: "not_found" });
    expect((await prod(prodB)).is_unavailable).toBe(false);
    h.client = ownerB.client;
    expect(await setProductUnavailableAction(prodA, true)).toEqual({ ok: false, error: "not_found" });
    expect((await prod(prodA)).is_unavailable).toBe(false);
  }, 60_000);

  it("test_AS_138_owner_resolves_a_request_of_own_venue_with_name_recorded_by_the_database", async () => {
    h.client = ownerA.client;
    const r = await resolveRequestAction(reqA);
    expect(r.ok).toBe(true);
    const row = await reqRow(reqA);
    expect(row.resolved_at).not.toBeNull();
    expect(row.resolved_by).toBe(ownerA.id);
    expect(row.resolved_by_name).toBe("Ime oa");
    // ponovno rješavanje se ne računa kao uspjeh i ne mijenja zapis
    const again = await resolveRequestAction(reqA);
    expect(again.ok).toBe(false);
    expect((await reqRow(reqA)).resolved_by).toBe(ownerA.id);
  }, 60_000);

  it("test_AS_138_owner_cannot_resolve_a_request_of_another_venue", async () => {
    h.client = ownerA.client;
    const r = await resolveRequestAction(reqB);
    expect(r.ok).toBe(false);
    const row = await reqRow(reqB);
    expect(row.resolved_at).toBeNull();
    expect(row.resolved_by).toBeNull();
  }, 60_000);

  it("test_AS_081_staff_may_change_only_is_unavailable_and_owner_may_change_other_columns", async () => {
    // zaposleni: is_unavailable prolazi
    const ok = await staffA.client.from("products").update({ is_unavailable: true }).eq("id", prodA).select("id");
    expect(ok.error).toBeNull();
    expect(ok.data).toHaveLength(1);
    // zaposleni: is_unavailable + bilo koja druga kolona u istom upitu = cijeli upit odbijen, ništa se ne mijenja
    const otherCat = (await admin.from("categories").insert({ venue_id: A, name: "Druga", position: 2 }).select("id").single()).data!.id as string;
    const before = await prod(prodA);
    for (const patch of [{ name: "Hakovan" }, { description: "x" }, { price: 0.01 }, { is_hidden: true }, { position: 99 }, { category_id: otherCat }, { created_at: "2020-01-01T00:00:00Z" }]) {
      const r = await staffA.client.from("products").update({ is_unavailable: false, ...patch }).eq("id", prodA).select("id");
      expect(r.error, JSON.stringify(patch)).not.toBeNull();
    }
    expect(await prod(prodA)).toEqual(before);
    // vlasnik: ostale kolone svog proizvoda smije mijenjati
    const o = await ownerA.client.from("products").update({ name: "Espresso 2", price: 2, description: "nov", position: 5 }).eq("id", prodA).select("id");
    expect(o.error).toBeNull();
    expect(await prod(prodA)).toMatchObject({ name: "Espresso 2", price: 2, description: "nov", position: 5 });
  }, 60_000);
});
