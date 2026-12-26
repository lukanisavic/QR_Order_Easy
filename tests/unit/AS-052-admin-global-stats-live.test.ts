// @vitest-environment node
// F073: RPC admin_platform_stats samo za superadmina; zbir se mijenja za tačno onoliko koliko test lokali donose (živa baza).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parsePlatformStats } from "@/lib/admin/platform-stats";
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

describe.skipIf(!have)("F073 zbirna statistika platforme (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", tblA = "";
  let sa: Client, ownerA: Client, staffA: Client;
  let before: NonNullable<ReturnType<typeof parsePlatformStats>>;

  async function mkVenue(tag: string, status: string) {
    const { data, error } = await retryNet(async () =>
      admin.from("venues").insert({ name: `Test F073 ${tag} ${sfx}`, status }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string | null, tag: string, role: "owner" | "staff" | "superadmin") {
    const email = `test-f073-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin.from("profiles").insert({ id: data.user.id, role, username: `f073${tag}.${sfx}`, venue_id, display_name: `F073 ${tag}` });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, liveOpts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }
  const stats = async (c: Client) => {
    const r = await c.rpc("admin_platform_stats");
    expect(r.error).toBeNull();
    return parsePlatformStats(r.data)!;
  };

  beforeAll(async () => {
    sa = await mkUser(null, "sa", "superadmin");
    before = await stats(sa);
    A = await mkVenue("A", "trial");
    await mkVenue("B", "disabled");
    ownerA = await mkUser(A, "oa", "owner");
    staffA = await mkUser(A, "sa2", "staff");
    tblA = (await admin.from("tables").insert({ venue_id: A, number: 1, name: "Sto A" }).select("id").single().throwOnError()).data!.id;
    for (const at of ["2026-10-20T10:00:00Z", "2026-10-20T11:00:00Z"]) {
      const { data, error } = await admin.from("orders").insert({ venue_id: A, table_id: tblA, device_token: "dev-f073-aaaaaaaa" }).select("id").single();
      if (error || !data) throw error;
      expect((await admin.from("order_items").insert({ order_id: data.id, name_snapshot: "Kafa F073", price_snapshot: 2, quantity: 1 })).error).toBeNull();
      expect((await admin.from("orders").update({ status: "served", created_at: new Date(Date.parse(at) - 600_000).toISOString(), served_at: at }).eq("id", data.id)).error).toBeNull();
    }
    // F177 odluka: odbijena porudžbina se NE broji u ukupnom broju (isto pravilo kao AS-149/AS-154/AS-152)
    const rej = await admin.from("orders").insert({ venue_id: A, table_id: tblA, device_token: "dev-f073-aaaaaaaa" }).select("id").single();
    if (rej.error || !rej.data) throw rej.error;
    expect((await admin.from("order_items").insert({ order_id: rej.data.id, name_snapshot: "Odbijeno F073", price_snapshot: 2, quantity: 1 })).error).toBeNull();
    expect((await admin.from("orders").update({ status: "rejected", reject_reason: "test" }).eq("id", rej.data.id)).error).toBeNull();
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

  it("test_AS_052_superadmin_totals_grow_by_exactly_the_test_venues_and_orders", async () => {
    const after = await stats(sa);
    expect(after.venuesByStatus.trial - before.venuesByStatus.trial).toBe(1);
    expect(after.venuesByStatus.disabled - before.venuesByStatus.disabled).toBe(1);
    expect(after.venuesByStatus.active).toBe(before.venuesByStatus.active);
    expect(after.venuesTotal - before.venuesTotal).toBe(2);
    expect(after.ordersTotal - before.ordersTotal).toBe(2); // 2 posluženo; treća (odbijena) se ne broji
  });

  it("test_AS_052_rejected_order_is_not_counted_in_platform_total_nor_in_venue_daily_rows", async () => {
    const rows = await admin.from("daily_venue_stats").select("orders_count,rejected_count").eq("venue_id", A);
    expect(rows.data?.reduce((x, r) => x + r.orders_count, 0)).toBe(2);
    expect(rows.data?.reduce((x, r) => x + r.rejected_count, 0)).toBe(1);
  }, 60_000);

  it("test_AS_052_owner_and_staff_and_anon_cannot_call_the_aggregate", async () => {
    for (const c of [ownerA, staffA]) {
      const r = await c.rpc("admin_platform_stats");
      expect(r.error).not.toBeNull();
      expect(r.data).toBeNull();
    }
    const anon: Client = createClient(url!, anonKey!, liveOpts);
    expect((await anon.rpc("admin_platform_stats")).error).not.toBeNull();
  }, 60_000);

  it("test_AS_052_reading_the_aggregate_does_not_change_data", async () => {
    const a = await stats(sa);
    const b = await stats(sa);
    expect(b).toEqual(a);
    const rows = await admin.from("daily_venue_stats").select("orders_count").eq("venue_id", A);
    expect(rows.data?.reduce((x, r) => x + r.orders_count, 0)).toBe(2);
  }, 60_000);
});
