// @vitest-environment node
// F071: sažetak početne strane vlasnika (živa baza). AS-154: današnje, aktivne sada, prosječno vrijeme; samo svoj lokal.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadHomeSummary } from "@/lib/panel/home-summary";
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

describe.skipIf(!have)("F071 početna strana vlasnika (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "", tblA = "", tblB = "";
  let ownerA: Client, ownerB: Client;
  const TODAY = "2026-10-20";

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () => admin.from("venues").insert({ name: `Test F071 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkOwner(venue_id: string, tag: string) {
    const email = `test-f071-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    expect((await admin.from("profiles").insert({ id: data.user.id, role: "owner", username: `f071${tag}.${sfx}`, venue_id, display_name: `F071 ${tag}` })).error).toBeNull();
    const c: Client = createClient(url!, anonKey!, liveOpts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }
  async function order(venue: string, table: string, status?: "served") {
    const { data, error } = await admin.from("orders").insert({ venue_id: venue, table_id: table, device_token: "dev-f071-aaaaaaaa" }).select("id").single();
    if (error || !data) throw error;
    expect((await admin.from("order_items").insert({ order_id: data.id, name_snapshot: "Kafa F071", price_snapshot: 2, quantity: 1 })).error).toBeNull();
    if (status) {
      const at = "2026-10-20T10:00:00Z";
      expect((await admin.from("orders").update({ status, created_at: new Date(Date.parse(at) - 300_000).toISOString(), served_at: at }).eq("id", data.id)).error).toBeNull();
    }
  }

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    ownerA = await mkOwner(A, "oa");
    ownerB = await mkOwner(B, "ob");
    tblA = (await admin.from("tables").insert({ venue_id: A, number: 1, name: "Sto A" }).select("id").single().throwOnError()).data!.id;
    tblB = (await admin.from("tables").insert({ venue_id: B, number: 1, name: "Sto B" }).select("id").single().throwOnError()).data!.id;
    await order(B, tblB, "served");
    await order(B, tblB);
    await order(B, tblB);
    await order(A, tblA);
  }, 90_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) for (const t of ["orders", "service_requests", "products", "tables", "categories"]) await step(admin.from(t).delete().eq("venue_id", v));
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_154_owner_sees_active_orders_and_average_serve_time_of_own_venue", async () => {
    const r = await loadHomeSummary(ownerB, B, TODAY);
    if (!r.ok) throw new Error("loadHomeSummary failed");
    expect(r.data).toMatchObject({ today: 1, active: 2, serveMinutes: 5 }); // today = jedna posluženo porudžbina (F177)
  }, 60_000);

  it("test_AS_154_other_venue_is_not_exposed", async () => {
    const r = await loadHomeSummary(ownerA, B, TODAY); // RLS: tuđi lokal je prazan
    if (!r.ok) throw new Error("load");
    expect(r.data).toEqual({ today: 0, active: 0, serveMinutes: null });
    const own = await loadHomeSummary(ownerA, A, TODAY);
    if (!own.ok) throw new Error("load");
    expect(own.data.active).toBe(1);
  }, 60_000);
});
