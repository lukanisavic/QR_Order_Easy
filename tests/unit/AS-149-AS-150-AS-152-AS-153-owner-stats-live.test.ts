// @vitest-environment node
// F069: statistika vlasnika (živa baza). AS-149 brojevi, AS-150 top 10, AS-152 odbijene se ne računaju, AS-153 starije od 7 dana.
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

describe.skipIf(!have)("F069 statistika vlasnika (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "", tblA = "", tblB = "";
  let ownerA: Client, ownerB: Client, staffB: Client;
  const TODAY = "2026-10-20"; // utorak; sedmica počinje 2026-10-19

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () =>
      admin.from("venues").insert({ name: `Test F069 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string, tag: string, role: "owner" | "staff") {
    const email = `test-f069-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin.from("profiles").insert({ id: data.user.id, role, username: `f069${tag}.${sfx}`, venue_id, display_name: `F069 ${tag}` });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, liveOpts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }
  async function finished(venue: string, table: string, status: "served" | "rejected", at: string, items: Array<[string, number]>, secs = 300) {
    const { data, error } = await admin.from("orders").insert({ venue_id: venue, table_id: table, device_token: "dev-f069-aaaaaaaa" }).select("id").single();
    if (error || !data) throw error;
    expect((await admin.from("order_items").insert(items.map(([n, q]) => ({ order_id: data.id, name_snapshot: n, price_snapshot: 2, quantity: q })))).error).toBeNull();
    const created = new Date(Date.parse(at) - secs * 1000).toISOString();
    const upd = await admin.from("orders").update(
      status === "served" ? { status, created_at: created, served_at: at } : { status, created_at: created, rejected_at: at, reject_reason: "x" },
    ).eq("id", data.id);
    expect(upd.error).toBeNull();
  }

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    ownerA = await mkUser(A, "oa", "owner");
    ownerB = await mkUser(B, "ob", "owner");
    staffB = await mkUser(B, "sb", "staff");
    tblA = (await admin.from("tables").insert({ venue_id: A, number: 1, name: "Sto A" }).select("id").single().throwOnError()).data!.id;
    tblB = (await admin.from("tables").insert({ venue_id: B, number: 1, name: "Sto B" }).select("id").single().throwOnError()).data!.id;
    await finished(B, tblB, "served", "2026-10-05T10:00:00Z", [["Alfa F069", 2]]);
    await finished(B, tblB, "served", "2026-10-14T10:00:00Z", [["Beta F069", 3]]);
    await finished(B, tblB, "rejected", "2026-10-14T11:00:00Z", [["Alfa F069", 5]]);
    await finished(B, tblB, "served", "2026-10-20T10:00:00Z", [["Alfa F069", 1]]);
    await finished(B, tblB, "served", "2026-09-15T10:00:00Z", [["Zeta F069", 7]]); // starije od 7 dana (i iz prošlog mjeseca)
    await finished(A, tblA, "served", "2026-10-20T10:00:00Z", [["Tudje F069", 9]]);
  }, 90_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) for (const t of ["orders", "service_requests", "products", "tables", "categories"]) await step(admin.from(t).delete().eq("venue_id", v));
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_149_owner_sees_order_counts_for_today_week_and_month", async () => {
    const r = await loadOwnerStats(ownerB, B, TODAY, "7d", "week");
    assertOk(r);
    // F169: broje se primljene porudžbine; odbijena (14.10.) se ne računa (AS-152)
    expect(r.data.counts).toEqual({ today: 1, week: 1, month: 3 });
  }, 60_000);

  it("test_AS_150_top_products_by_quantity_for_selected_period", async () => {
    const week = await loadOwnerStats(ownerB, B, TODAY, "7d", "week");
    const today = await loadOwnerStats(ownerB, B, TODAY, "today", "week");
    const month = await loadOwnerStats(ownerB, B, TODAY, "month", "week");
    const prev = await loadOwnerStats(ownerB, B, TODAY, "prev_month", "week");
    assertOk(week); assertOk(today); assertOk(month); assertOk(prev);
    expect(week.data.best).toEqual([{ productName: "Beta F069", quantity: 3 }, { productName: "Alfa F069", quantity: 1 }]);
    expect(today.data.best).toEqual([{ productName: "Alfa F069", quantity: 1 }]);
    expect(month.data.best).toEqual([{ productName: "Alfa F069", quantity: 3 }, { productName: "Beta F069", quantity: 3 }]);
    expect(prev.data.best).toEqual([{ productName: "Zeta F069", quantity: 7 }]);
  }, 60_000);

  it("test_AS_152_rejected_orders_are_not_counted_in_best_sellers", async () => {
    const r = await loadOwnerStats(ownerB, B, TODAY, "7d", "week");
    assertOk(r);
    // odbijeno je 5 x Alfa; u najprodavanijima je samo 1 posluženo
    expect(r.data.best.find((p) => p.productName === "Alfa F069")?.quantity).toBe(1);
    const rows = (await ownerB.from("daily_venue_stats").select("served_count, rejected_count, serve_seconds_sum").eq("venue_id", B).eq("day", "2026-10-14")).data!;
    // prosjek posluženja: samo poslužene (300 s), odbijena ne ulazi u zbir
    expect(rows[0]).toMatchObject({ served_count: 1, rejected_count: 1, serve_seconds_sum: 300 });
  }, 60_000);

  it("test_AS_151_AS_152_average_serve_minutes_exclude_rejected_orders", async () => {
    const r = await loadOwnerStats(ownerB, B, TODAY, "month", "week");
    assertOk(r);
    // sve poslužene u oktobru su trajale 300 s = 5 min; odbijena (14.10.) ne ulazi u prosjek
    expect(r.data.serveMinutes).toEqual({ today: 5, week: 5, month: 5 });
    const none = await loadOwnerStats(ownerA, B, TODAY, "month", "week"); // tuđi lokal: nema redova
    assertOk(none);
    expect(none.data.serveMinutes).toEqual({ today: null, week: null, month: null });
  }, 60_000);

  it("test_AS_151_average_serve_time_is_weighted_by_served_count_across_days_through_the_db", async () => {
    // Različita trajanja po danima: težinski prosjek (ukupne sekunde / broj posluženih) != prosjek dnevnih prosjeka.
    const C = await mkVenue("C");
    const ownerC = await mkUser(C, "oc", "owner");
    const tblC = (await admin.from("tables").insert({ venue_id: C, number: 1, name: "Sto C" }).select("id").single()).data!.id;
    const day = "2026-11-18"; // srijeda; sedmica počinje 2026-11-16
    await finished(C, tblC, "served", "2026-11-18T10:00:00Z", [["Kafa F069", 1]], 60);
    await finished(C, tblC, "served", "2026-11-17T10:00:00Z", [["Kafa F069", 1]], 600);
    await finished(C, tblC, "served", "2026-11-17T11:00:00Z", [["Kafa F069", 1]], 120);
    await finished(C, tblC, "served", "2026-11-03T10:00:00Z", [["Kafa F069", 1]], 1500);
    await finished(C, tblC, "rejected", "2026-11-17T12:00:00Z", [["Kafa F069", 1]], 9000); // odbijena ne ulazi u prosjek
    const r = await loadOwnerStats(ownerC, C, day, "today", "week");
    assertOk(r);
    // danas: 60 s = 1,0 min; sedmica: (60+600+120)/3 = 260 s = 4,3 min (prosjek dnevnih prosjeka bi dao 3,5);
    // mjesec: (60+600+120+1500)/4 = 570 s = 9,5 min (prosjek dnevnih prosjeka bi dao 10,7)
    expect(r.data.serveMinutes).toEqual({ today: 1, week: 4.3, month: 9.5 });
  }, 90_000);

  it("test_AS_153_weekly_and_monthly_chart_include_periods_older_than_7_days", async () => {
    const w = await loadOwnerStats(ownerB, B, TODAY, "7d", "week");
    const m = await loadOwnerStats(ownerB, B, TODAY, "7d", "month");
    assertOk(w); assertOk(m);
    expect(w.data.chart).toHaveLength(12);
    expect(w.data.chart.find((c) => c.start === "2026-10-05")?.orders).toBe(1);
    expect(w.data.chart.find((c) => c.start === "2026-10-12")?.orders).toBe(1);
    expect(w.data.chart.at(-1)).toEqual({ start: "2026-10-19", orders: 1 });
    expect(m.data.chart.find((c) => c.start === "2026-09-01")?.orders).toBe(1);
    expect(m.data.chart.at(-1)).toEqual({ start: "2026-10-01", orders: 3 });
  }, 60_000);

  it("test_AS_149_other_venue_and_staff_role_are_not_exposed", async () => {
    const other = await loadOwnerStats(ownerA, B, TODAY, "month", "week"); // tuđi lokal: RLS vraća prazno
    assertOk(other);
    expect(other.data.counts).toEqual({ today: 0, week: 0, month: 0 }); expect(other.data.best).toEqual([]);
    const staff = await loadOwnerStats(staffB, B, TODAY, "month", "week"); // zaposleni ne vidi statistiku
    assertOk(staff);
    expect(staff.data.counts.month).toBe(0);
    const own = await loadOwnerStats(ownerA, A, TODAY, "month", "week");
    assertOk(own);
    expect(own.data.best).toEqual([{ productName: "Tudje F069", quantity: 9 }]);
  }, 60_000);
});
