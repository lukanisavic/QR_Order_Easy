// @vitest-environment node
// F176: statistika ne smije biti odsječena na 1000 redova (PostgREST ograničenje). AS-150: najprodavaniji proizvodi;
// AS-153: sedmični/mjesečni zbirovi. Živa baza; sve što se zasije briše se u afterAll.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchProductStats, fetchVenueStats } from "@/lib/stats/fetch";
import { topProducts } from "@/lib/stats/owner-stats";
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

describe.skipIf(!have)("F176 statistika preko 1000 redova (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  let venue = "";
  let venue2 = "";
  let userId = "";
  let owner: Client, other: Client;
  let otherUser = "";
  const COMMON = 40; // proizvoda koji se prodaju svaki dan 1..29
  const day = (d: number) => `2026-11-${String(d).padStart(2, "0")}`;

  async function mkUser(venue_id: string | null, tag: string) {
    const email = `test-f176-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    const ins = await admin.from("profiles").insert({ id: data.user.id, role: "owner", username: `f176${tag}.${sfx}`, venue_id, display_name: `F176 ${tag}` });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, liveOpts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return { c, id: data.user.id };
  }

  beforeAll(async () => {
    const v = await retryNet(async () => admin.from("venues").insert({ name: `test-f176 ${sfx}`, status: "active" }).select("id").single());
    if (v.error || !v.data) throw v.error;
    venue = v.data.id;
    const u = await mkUser(venue, "ow");
    owner = u.c; userId = u.id;
    const v2 = await admin.from("venues").insert({ name: `test-f176 other ${sfx}`, status: "active" }).select("id").single();
    if (v2.error || !v2.data) throw v2.error;
    venue2 = v2.data.id;
    const o = await mkUser(venue2, "ot"); // vlasnik drugog lokala
    other = o.c; otherUser = o.id;

    const prod: Array<{ venue_id: string; day: string; product_name: string; quantity: number }> = [];
    const venueRows: Array<{ venue_id: string; day: string; orders_count: number; served_count: number; rejected_count: number; serve_seconds_sum: number }> = [];
    for (let d = 1; d <= 29; d++) {
      for (let p = 0; p < COMMON; p++) prod.push({ venue_id: venue, day: day(d), product_name: `Zajednicki ${String(p).padStart(2, "0")} ${sfx}`, quantity: 1 });
    }
    prod.push({ venue_id: venue, day: day(30), product_name: `Samo zadnji dan ${sfx}`, quantity: 60 });
    for (let d = 1; d <= 30; d++) venueRows.push({ venue_id: venue, day: day(d), orders_count: 2, served_count: 1, rejected_count: 1, serve_seconds_sum: 60 });
    for (let i = 0; i < prod.length; i += 500) {
      const r = await admin.from("daily_product_stats").insert(prod.slice(i, i + 500));
      expect(r.error).toBeNull();
    }
    expect((await admin.from("daily_venue_stats").insert(venueRows)).error).toBeNull();
    expect(prod.length).toBeGreaterThan(1000);
  }, 120_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      if (venue) {
        await step(admin.from("daily_product_stats").delete().eq("venue_id", venue));
        await step(admin.from("daily_venue_stats").delete().eq("venue_id", venue));
      }
      for (const id of [userId, otherUser]) if (id) await step(admin.from("profiles").delete().eq("id", id));
      for (const id of [userId, otherUser]) if (id) await step(admin.auth.admin.deleteUser(id));
      for (const v of [venue, venue2]) if (v) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_150_top_10_includes_product_sold_only_on_last_day_with_over_1000_rows", async () => {
    const r = await fetchProductStats(owner, venue, day(1), day(30), "month");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const top = topProducts(r.data);
    expect(top[0]).toEqual({ productName: `Samo zadnji dan ${sfx}`, quantity: 60 });
    expect(top).toHaveLength(10);
    // zajednički proizvodi imaju tačno 29 (nijedan dan nije izgubljen)
    const common = r.data.find((t) => t.productName.startsWith("Zajednicki 00"));
    expect(common?.quantity).toBe(29);
    expect(r.data).toHaveLength(COMMON + 1);
  }, 60_000);

  it("test_AS_153_venue_totals_cover_every_day_and_period_buckets_are_correct", async () => {
    const m = await fetchVenueStats(owner, venue, day(1), day(30), "month");
    if (!m.ok) throw new Error("month");
    expect(m.data).toEqual([{ start: "2026-11-01", orders: 60, served: 30, rejected: 30, serveSecondsSum: 1800, avgServeSeconds: 60 }]);
    const w = await fetchVenueStats(owner, venue, day(1), day(30), "week");
    if (!w.ok) throw new Error("week");
    // 2026-11-01 je nedjelja: sedmica od 2026-10-26 ima 1 dan; zatim pune sedmice i zadnja od 2026-11-30 sa 1 danom
    expect(w.data.map((x) => [x.start, x.orders])).toEqual([
      ["2026-11-30", 2], ["2026-11-23", 14], ["2026-11-16", 14], ["2026-11-09", 14], ["2026-11-02", 14], ["2026-10-26", 2],
    ]);
  }, 60_000);

  it("test_AS_150_other_owner_gets_no_rows_from_this_venue", async () => {
    const r = await fetchProductStats(other, venue, day(1), day(30), "month");
    expect(r).toEqual({ ok: true, data: [] });
    const v = await fetchVenueStats(other, venue, day(1), day(30), "month");
    expect(v).toEqual({ ok: true, data: [] });
    const anon: Client = createClient(url!, anonKey!, liveOpts);
    expect((await anon.rpc("stats_product_totals", { p_venue_id: venue, p_from: day(1), p_to: day(30), p_period: "month" })).error).not.toBeNull();
  }, 60_000);

  it("test_AS_153_unknown_period_raises_instead_of_returning_empty", async () => {
    for (const fn of ["stats_product_totals", "stats_venue_totals"] as const) {
      for (const p_period of ["day", "", "WEEK"]) {
        const r = await owner.rpc(fn, { p_venue_id: venue, p_from: day(1), p_to: day(30), p_period });
        expect(r.error?.message ?? "", `${fn}/${p_period}`).toMatch(/invalid p_period/);
      }
    }
    const ok = await owner.rpc("stats_venue_totals", { p_venue_id: venue, p_from: day(1), p_to: day(30), p_period: "week" });
    expect(ok.error).toBeNull();
  }, 60_000);
});
