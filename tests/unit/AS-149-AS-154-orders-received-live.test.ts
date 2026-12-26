// @vitest-environment node
// F169 (M7 scrutiny FU-1): broj porudžbina = PRIMLJENE u danu (created_at, Europe/Podgorica), bez odbijenih. Živa baza.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { podgoricaDate } from "@/lib/admin/trial-expiring";
import { loadHomeSummary } from "@/lib/panel/home-summary";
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

describe.skipIf(!have)("F169 broj primljenih porudžbina (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  const NOW_DAY = podgoricaDate(new Date());

  async function mkVenueWithOwner(tag: string) {
    const v = await retryNet(async () => admin.from("venues").insert({ name: `Test F169 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (v.error || !v.data) throw v.error;
    venueIds.push(v.data.id);
    const email = `test-f169-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const u = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (u.error || !u.data.user) throw u.error;
    userIds.push(u.data.user.id);
    expect((await admin.from("profiles").insert({ id: u.data.user.id, role: "owner", username: `f169${tag}.${sfx}`, venue_id: v.data.id, display_name: `F169 ${tag}` })).error).toBeNull();
    const owner: Client = createClient(url!, anonKey!, liveOpts);
    expect((await owner.auth.signInWithPassword({ email, password })).error).toBeNull();
    const t = await admin.from("tables").insert({ venue_id: v.data.id, number: 1, name: "Sto" }).select("id").single();
    if (t.error || !t.data) throw t.error;
    return { venue: v.data.id as string, table: t.data.id as string, owner };
  }
  async function mkOrder(venue: string, table: string, patch?: Record<string, unknown>) {
    const { data, error } = await admin.from("orders").insert({ venue_id: venue, table_id: table, device_token: "dev-f169-aaaaaaaa" }).select("id").single();
    if (error || !data) throw error;
    expect((await admin.from("order_items").insert({ order_id: data.id, name_snapshot: "Kafa F169", price_snapshot: 2, quantity: 1 })).error).toBeNull();
    if (patch) expect((await admin.from("orders").update(patch).eq("id", data.id)).error).toBeNull();
    return data.id as string;
  }

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) for (const t of ["orders", "service_requests", "products", "tables", "categories"]) await step(admin.from(t).delete().eq("venue_id", v));
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  let open: Awaited<ReturnType<typeof mkVenueWithOwner>>;
  beforeAll(async () => { open = await mkVenueWithOwner("open"); }, 60_000);

  it("test_AS_149_AS_154_two_pending_orders_today_count_as_two_on_stats_and_home", async () => {
    await mkOrder(open.venue, open.table);
    await mkOrder(open.venue, open.table);
    const stats = await loadOwnerStats(open.owner, open.venue, NOW_DAY, "today", "week");
    assertOk(stats);
    expect(stats.data.counts.today).toBe(2);
    expect(stats.data.counts.week).toBeGreaterThanOrEqual(2);
    expect(stats.data.counts.month).toBeGreaterThanOrEqual(2);
    const home = await loadHomeSummary(open.owner, open.venue, NOW_DAY);
    assertOk(home);
    expect(home.data.today).toBe(2);
    expect(home.data.active).toBe(2);
  }, 60_000);

  it("test_AS_149_rejected_order_is_not_counted_and_repeated_updates_do_not_double_count", async () => {
    const c = await mkVenueWithOwner("rej");
    const keep = await mkOrder(c.venue, c.table);
    const rej = await mkOrder(c.venue, c.table);
    await mkOrder(c.venue, c.table);
    const load = async () => { const r = await loadOwnerStats(c.owner, c.venue, NOW_DAY, "today", "week"); assertOk(r); return r.data.counts.today; };
    expect(await load()).toBe(3);
    expect((await admin.from("orders").update({ status: "rejected", rejected_at: new Date().toISOString(), reject_reason: "x" }).eq("id", rej)).error).toBeNull();
    expect(await load()).toBe(2);
    // ponovljen događaj nad istom porudžbinom ne umanjuje ni ne uvećava ponovo
    expect((await admin.from("orders").update({ reject_reason: "y" }).eq("id", rej)).error).toBeNull();
    expect((await admin.from("orders").update({ note: "n" }).eq("id", keep)).error).toBeNull();
    expect(await load()).toBe(2);
  }, 90_000);

  it("test_AS_149_order_served_after_midnight_counts_on_the_day_it_was_received", async () => {
    const c = await mkVenueWithOwner("mid");
    // primljena 23:50 po Podgorici (22:50Z, zimsko vrijeme), posluženo 00:10 sljedećeg dana
    await mkOrder(c.venue, c.table, { status: "served", created_at: "2026-11-10T22:50:00Z", served_at: "2026-11-10T23:10:00Z" });
    const d1 = await loadOwnerStats(c.owner, c.venue, "2026-11-10", "today", "week");
    const d2 = await loadOwnerStats(c.owner, c.venue, "2026-11-11", "today", "week");
    assertOk(d1); assertOk(d2);
    expect(d1.data.counts.today).toBe(1); // dan prijema
    expect(d2.data.counts.today).toBe(0); // dan posluženja se ne broji kao dan prijema
    expect(d2.data.counts.week).toBe(1); // ukupno i dalje tačno jednom (sedmica 9.-15.11.)
    // posluženo (prihod/vrijeme) ostaje na danu posluženja
    const rows = (await c.owner.from("daily_venue_stats").select("day, orders_count, served_count").eq("venue_id", c.venue).gte("day", "2026-11-10").lte("day", "2026-11-11").order("day")).data!;
    expect(rows).toEqual([{ day: "2026-11-10", orders_count: 1, served_count: 0 }, { day: "2026-11-11", orders_count: 0, served_count: 1 }]);
  }, 90_000);

  it("test_AS_149_count_survives_deleting_old_orders", async () => {
    const c = await mkVenueWithOwner("old");
    const id = await mkOrder(c.venue, c.table, { created_at: "2026-11-03T10:00:00Z" });
    expect((await admin.from("orders").delete().eq("id", id)).error).toBeNull();
    const r = await loadOwnerStats(c.owner, c.venue, "2026-11-03", "today", "week");
    assertOk(r);
    expect(r.data.counts.today).toBe(1);
  }, 60_000);
});
