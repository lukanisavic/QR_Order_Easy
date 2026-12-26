// @vitest-environment node
// F068: automatsko brisanje porudžbina starijih od 7 dana (živa baza). AS-141.
// F225: čišćenje briše u SVIM lokalima, pa na udaljenoj bazi samo uz E2E_ALLOW_LIVE_RETENTION=1; u CI-ju obavezno (lokalni stek).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";
import { dangerousTestAllowed } from "../helpers/local-stack";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
const runCleanup = dangerousTestAllowed(process.env, "E2E_ALLOW_LIVE_RETENTION") && have;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
// Granica od 7 dana: tačno iznad (7 d + 1 h) se briše, tik ispod (6 d 23 h) ostaje.
const JUST_OVER = 7 + 1 / 24;
const JUST_UNDER = 7 - 1 / 24;

describe.skipIf(!runCleanup)("F068 brisanje starih porudžbina (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "", tblA = "", tblB = "";
  let ownerA: Client;

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () =>
      admin.from("venues").insert({ name: `F068 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkOrder(venue: string, table: string, name: string, qty = 2) {
    const { data, error } = await admin.from("orders")
      .insert({ venue_id: venue, table_id: table, device_token: "dev-f068-aaaaaaaa" }).select("id").single();
    if (error || !data) throw error;
    expect((await admin.from("order_items").insert({ order_id: data.id, name_snapshot: name, price_snapshot: 2, quantity: qty })).error).toBeNull();
    return data.id as string;
  }
  async function serve(id: string, createdAt: string) {
    const r = await admin.from("orders").update({ status: "served", created_at: createdAt, served_at: new Date().toISOString() }).eq("id", id);
    expect(r.error).toBeNull();
  }
  const ids = async (table: string, col: string, v: string) =>
    ((await admin.from(table).select("id").eq(col, v)).data ?? []).map((r: { id: string }) => r.id);
  const stats = async (v: string) => ({
    v: (await admin.from("daily_venue_stats").select("*").eq("venue_id", v).order("day")).data,
    p: (await admin.from("daily_product_stats").select("*").eq("venue_id", v).order("day").order("product_name")).data,
  });

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    const email = `test-f068-oa-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    expect((await admin.from("profiles").insert({ id: data.user.id, role: "owner", username: `f068oa.${sfx}`, venue_id: A, display_name: "F068 oa" })).error).toBeNull();
    ownerA = createClient(url!, anonKey!, liveOpts);
    expect((await ownerA.auth.signInWithPassword({ email, password })).error).toBeNull();
    // F124 (M8 FU-6): provjera greške + ponavljanje na mrežnoj grešci, da pad ne završi sa "Cannot read properties of null".
    const mkTable = async (venue: string, name: string) => {
      const { data, error } = await retryNet(async () => admin.from("tables").insert({ venue_id: venue, number: 1, name }).select("id").single());
      if (error || !data) throw new Error(`tables insert (${name}) failed: ${error?.message ?? "no row"}`);
      return data.id as string;
    };
    tblA = await mkTable(A, "Sto A");
    tblB = await mkTable(B, "Sto B");
  }, 60_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) {
        for (const t of ["orders", "service_requests", "products", "tables", "categories"]) await step(admin.from(t).delete().eq("venue_id", v));
      }
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_141_orders_and_requests_older_than_7_days_are_deleted_new_and_stats_stay", async () => {
    const oldServed = await mkOrder(A, tblA, "Pivo F068", 3);
    await serve(oldServed, ago(JUST_OVER));
    const oldOpen = await mkOrder(A, tblA, "Kafa F068");
    expect((await admin.from("orders").update({ created_at: ago(JUST_OVER) }).eq("id", oldOpen)).error).toBeNull();
    const newServed = await mkOrder(A, tblA, "Sok F068");
    await serve(newServed, ago(JUST_UNDER));
    const newOpen = await mkOrder(A, tblA, "Čaj F068");
    const otherNew = await mkOrder(B, tblB, "Voda F068");
    const otherOld = await mkOrder(B, tblB, "Voda F068");
    await serve(otherOld, ago(10));

    const mkReq = async (venue: string, table: string, createdAt: string) => {
      const r = await admin.from("service_requests")
        .insert({ venue_id: venue, table_id: table, device_token: "dev-f068-aaaaaaaa", kind: "waiter", created_at: createdAt })
        .select("id").single();
      expect(r.error).toBeNull();
      return r.data!.id as string;
    };
    const oldReq = await mkReq(A, tblA, ago(JUST_OVER));
    const newReqEdge = await mkReq(A, tblA, ago(JUST_UNDER));
    const newReq = await mkReq(A, tblA, ago(1));

    const statsBefore = { A: await stats(A), B: await stats(B) };
    expect(statsBefore.A.v).not.toHaveLength(0);
    const itemsBefore = (await admin.from("order_items").select("id").eq("order_id", newServed)).data!.length;

    const run = await admin.rpc("delete_old_orders");
    expect(run.error).toBeNull();
    expect(run.data.orders).toBeGreaterThanOrEqual(3);

    const left = await ids("orders", "venue_id", A);
    expect(left.sort()).toEqual([newServed, newOpen].sort());
    expect(await ids("order_items", "order_id", oldServed)).toEqual([]);
    expect(await ids("order_items", "order_id", oldOpen)).toEqual([]);
    expect((await admin.from("order_items").select("id").eq("order_id", newServed)).data).toHaveLength(itemsBefore);
    expect((await ids("service_requests", "venue_id", A)).sort()).toEqual([newReq, newReqEdge].sort());
    expect(oldReq).not.toBe(newReq);
    // drugi lokal: stara obrisana, nova ostaje
    expect((await ids("orders", "venue_id", B)).sort()).toEqual([otherNew]);
    // statistika identična
    expect({ A: await stats(A), B: await stats(B) }).toEqual(statsBefore);

    // prazno stanje: ponovni poziv ne puca i ne mijenja ništa
    const again = await admin.rpc("delete_old_orders");
    expect(again.error).toBeNull();
    expect(await ids("orders", "venue_id", A)).toHaveLength(2);
  }, 90_000);

  it("test_AS_141_finished_uncounted_old_order_is_counted_before_delete", async () => {
    const id = await mkOrder(B, tblB, "Pivo F068 neubrojano", 4);
    await serve(id, ago(12));
    // porudžbina je završena i stara; nakon čišćenja statistika mora ostati ista
    const before = await stats(B);
    expect((await admin.rpc("delete_old_orders")).error).toBeNull();
    expect(await ids("orders", "venue_id", B)).not.toContain(id);
    expect(await stats(B)).toEqual(before);
  }, 60_000);

  it("test_AS_141_signed_in_owner_cannot_read_the_cron_schedule", async () => {
    expect((await ownerA.rpc("cron_job_schedules")).error).not.toBeNull();
  }, 30_000);

  it("test_AS_141_application_roles_cannot_run_cleanup", async () => {
    const anon = createClient(url!, anonKey!, liveOpts);
    expect((await anon.rpc("delete_old_orders")).error).not.toBeNull();
    expect((await ownerA.rpc("delete_old_orders")).error).not.toBeNull();
  }, 30_000);
});

// Samo čitanje, pa se provjerava i na udaljenoj (živoj) bazi.
describe.skipIf(!have)("F068 raspored čišćenja (samo čitanje)", () => {
  it("test_AS_141_cron_job_delete_old_orders_is_scheduled_daily_at_02_00_and_active", async () => {
    const r = await createClient(url!, secret!, liveOpts).rpc("cron_job_schedules");
    expect(r.error).toBeNull();
    const job = (r.data as { jobname: string; schedule: string; active: boolean; command: string }[]).find((j) => j.jobname === "delete-old-orders");
    expect(job).toBeDefined();
    expect(job!.schedule).toBe("0 2 * * *");
    expect(job!.active).toBe(true);
    expect(job!.command).toMatch(/\bdelete_old_orders\s*\(\s*\)/);
    // aplikacione uloge ne smiju čitati raspored
    expect((await createClient(url!, anonKey!, liveOpts).rpc("cron_job_schedules")).error).not.toBeNull();
  }, 30_000);
});
