// @vitest-environment node
// F072: superadmin čita statistiku bilo kog lokala; vlasnik/zaposleni ne vide tuđu (živa baza).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadOwnerStats } from "@/lib/stats/owner-load";
import { assertOk } from "../helpers/assert-ok";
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

describe.skipIf(!have)("F072 statistika lokala za superadmina (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "", tblB = "";
  let sa: Client, ownerA: Client, staffB: Client;
  const TODAY = "2026-10-20";

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () =>
      admin.from("venues").insert({ name: `Test F072 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string | null, tag: string, role: "owner" | "staff" | "superadmin") {
    const email = `test-f072-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin.from("profiles").insert({ id: data.user.id, role, username: `f072${tag}.${sfx}`, venue_id, display_name: `F072 ${tag}` });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, liveOpts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }
  async function served(venue: string, table: string, at: string, items: Array<[string, number]>) {
    const { data, error } = await admin.from("orders").insert({ venue_id: venue, table_id: table, device_token: "dev-f072-aaaaaaaa" }).select("id").single();
    if (error || !data) throw error;
    expect((await admin.from("order_items").insert(items.map(([n, q]) => ({ order_id: data.id, name_snapshot: n, price_snapshot: 2, quantity: q })))).error).toBeNull();
    const upd = await admin.from("orders").update({ status: "served", created_at: new Date(Date.parse(at) - 600_000).toISOString(), served_at: at }).eq("id", data.id);
    expect(upd.error).toBeNull();
  }

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    sa = await mkUser(null, "sa", "superadmin");
    ownerA = await mkUser(A, "oa", "owner");
    staffB = await mkUser(B, "sb", "staff");
    tblB = (await admin.from("tables").insert({ venue_id: B, number: 1, name: "Sto B" }).select("id").single().throwOnError()).data!.id;
    await served(B, tblB, "2026-10-20T10:00:00Z", [["Espreso F072", 4]]);
    await served(B, tblB, "2026-10-20T11:00:00Z", [["Kafa F072", 1]]);
  }, 90_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) for (const t of ["orders", "service_requests", "products", "tables", "categories"]) await step(admin.from(t).delete().eq("venue_id", v));
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.from("profiles").delete().eq("id", u));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_051_superadmin_sees_counts_best_sellers_and_serve_time_of_any_venue", async () => {
    const r = await loadOwnerStats(sa, B, TODAY, "today", "week");
    assertOk(r);
    expect(r.data.counts).toEqual({ today: 2, week: 2, month: 2 });
    expect(r.data.best).toEqual([{ productName: "Espreso F072", quantity: 4 }, { productName: "Kafa F072", quantity: 1 }]);
    expect(r.data.serveMinutes.today).toBe(10);
  }, 60_000);

  it("test_AS_051_owner_of_another_venue_and_staff_cannot_see_the_venue_stats", async () => {
    const other = await loadOwnerStats(ownerA, B, TODAY, "today", "week");
    assertOk(other);
    expect(other.data.counts.month).toBe(0); expect(other.data.best).toEqual([]);
    const staff = await loadOwnerStats(staffB, B, TODAY, "today", "week");
    assertOk(staff);
    expect(staff.data.counts.month).toBe(0); expect(staff.data.best).toEqual([]);
  }, 60_000);

  it("test_AS_051_superadmin_reading_stats_does_not_change_other_venue_data", async () => {
    const r = await loadOwnerStats(sa, A, TODAY, "today", "week");
    assertOk(r);
    expect(r.data.counts).toEqual({ today: 0, week: 0, month: 0 });
    const rows = await admin.from("daily_venue_stats").select("orders_count").eq("venue_id", A);
    expect(rows.data).toEqual([]);
  }, 60_000);
});
