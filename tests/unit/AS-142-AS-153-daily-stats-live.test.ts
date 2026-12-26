// @vitest-environment node
// F067: dnevna statistika (živa baza). AS-142: statistika preživi brisanje detalja; AS-153: sedmični/mjesečni pregled.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchProductStats, fetchVenueStats } from "@/lib/stats/fetch";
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

describe.skipIf(!have)("F067 dnevna statistika (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "", tblA = "", tblB = "";
  let ownerA: Client, staffA: Client, ownerB: Client, superC: Client;

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () =>
      admin.from("venues").insert({ name: `F067 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string | null, tag: string, role: "owner" | "staff" | "superadmin") {
    const email = `test-f067-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin.from("profiles").insert({ id: data.user.id, role, username: `f067${tag}.${sfx}`, venue_id, display_name: `F067 ${tag}` });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, liveOpts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return c;
  }
  /** Porudžbina sa stavkama; zatim završena servisnom sesijom sa zadatim vremenom (stara porudžbina). */
  async function mkOrder(venue: string, table: string, items: Array<[string, number]>) {
    const { data, error } = await admin.from("orders")
      .insert({ venue_id: venue, table_id: table, device_token: "dev-f067-aaaaaaaa" }).select("id").single();
    if (error || !data) throw error;
    const ins = await admin.from("order_items").insert(items.map(([name, quantity]) => ({ order_id: data.id, name_snapshot: name, price_snapshot: 2, quantity })));
    expect(ins.error).toBeNull();
    return data.id as string;
  }
  async function finishAt(id: string, status: "served" | "rejected", createdAt: string, at: string) {
    const upd = await admin.from("orders").update(
      status === "served" ? { status, created_at: createdAt, served_at: at } : { status, created_at: createdAt, rejected_at: at, reject_reason: "x" },
    ).eq("id", id);
    expect(upd.error).toBeNull();
  }
  const venueRows = async (c: Client, v: string) => (await c.from("daily_venue_stats").select("*").eq("venue_id", v).order("day")).data ?? [];
  const productRows = async (c: Client, v: string) => (await c.from("daily_product_stats").select("*").eq("venue_id", v).order("day")).data ?? [];

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    ownerA = await mkUser(A, "oa", "owner");
    staffA = await mkUser(A, "sa", "staff");
    ownerB = await mkUser(B, "ob", "owner");
    superC = await mkUser(null, "su", "superadmin");
    tblA = (await admin.from("tables").insert({ venue_id: A, number: 1, name: "Sto A" }).select("id").single().throwOnError()).data!.id;
    tblB = (await admin.from("tables").insert({ venue_id: B, number: 1, name: "Sto B" }).select("id").single().throwOnError()).data!.id;
  }, 60_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) {
        for (const t of ["orders", "service_requests", "products", "tables", "categories"]) await step(admin.from(t).delete().eq("venue_id", v));
      }
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
      }); // dnevna statistika ide kaskadno
    }, 60_000);

    it("test_AS_142_stats_stay_after_order_details_are_deleted", async () => {
      const id = await mkOrder(A, tblA, [["Pivo F067", 2], ["Kafa F067", 1], ["Pivo F067", 3]]);
      for (const s of ["accepted", "preparing", "ready", "served"]) {
        const r = await ownerA.rpc("set_order_status", { p_order_id: id, p_new_status: s });
        expect(r.data).toMatchObject({ ok: true });
      }
      const today = (await ownerA.from("daily_venue_stats").select("day").eq("venue_id", A)).data!;
      expect(today).toHaveLength(1);
      const before = { v: await venueRows(ownerA, A), p: await productRows(ownerA, A) };
      expect(before.v[0]).toMatchObject({ orders_count: 1, served_count: 1, rejected_count: 0 });
      expect(before.v[0].serve_seconds_sum).toBeGreaterThanOrEqual(0);
      expect(before.p.map((r: { product_name: string; quantity: number }) => [r.product_name, r.quantity]).sort())
        .toEqual([["Kafa F067", 1], ["Pivo F067", 5]]);
      // brisanje detalja porudžbine (kao čišćenje starih)
      expect((await admin.from("orders").delete().eq("id", id)).error).toBeNull();
      expect((await admin.from("order_items").select("id").eq("order_id", id)).data).toEqual([]);
      expect(await venueRows(ownerA, A)).toEqual(before.v);
      expect(await productRows(ownerA, A)).toEqual(before.p);
    }, 60_000);

    it("test_AS_153_weekly_and_monthly_totals_include_periods_older_than_7_days", async () => {
      const days: Array<[string, string, string, "served" | "rejected"]> = [
        // [created, finished, items, status]; 2026-10-05 = ponedjeljak
        ["2026-10-05T10:00:00Z", "2026-10-05T10:10:00Z", "a", "served"], // 600 s
        ["2026-10-07T10:00:00Z", "2026-10-07T10:20:00Z", "a", "served"], // 1200 s
        ["2026-10-14T10:00:00Z", "2026-10-14T10:05:00Z", "b", "served"], // 300 s, naredna sedmica
        ["2026-10-14T11:00:00Z", "2026-10-14T11:01:00Z", "a", "rejected"],
        ["2026-10-31T23:00:00Z", "2026-10-31T23:30:00Z", "b", "served"], // 00:30 po Podgorici = 1. novembar (1800 s)
      ];
      for (const [c, f, k, st] of days) {
        const id = await mkOrder(B, tblB, [[`Stavka ${k} F067`, 2]]);
        await admin.from("orders").update({ status: "accepted" }).eq("id", id); // servisna sesija; ne broji se
        await finishAt(id, st, c, f);
      }
      const daily = await venueRows(ownerB, B);
      expect(daily.map((r: { day: string }) => r.day)).toEqual(["2026-10-05", "2026-10-07", "2026-10-14", "2026-11-01"]);

      const week = await fetchVenueStats(ownerB, B, "2026-09-01", "2026-12-31", "week");
      expect(week).toMatchObject({ ok: true });
      if (!week.ok) return;
      expect(week.data.map((w) => [w.start, w.orders, w.served, w.rejected, w.serveSecondsSum, w.avgServeSeconds])).toEqual([
        ["2026-10-26", 1, 1, 0, 1800, 1800],
        ["2026-10-12", 1, 1, 1, 300, 300],
        ["2026-10-05", 2, 2, 0, 1800, 900],
      ]);
      const month = await fetchVenueStats(ownerB, B, "2026-09-01", "2026-12-31", "month");
      if (!month.ok) throw new Error("month");
      expect(month.data.map((m) => [m.start, m.orders, m.served, m.rejected])).toEqual([["2026-11-01", 1, 1, 0], ["2026-10-01", 3, 3, 1]]);
      // uži opseg uzima samo dane iz njega
      const one = await fetchVenueStats(ownerB, B, "2026-10-14", "2026-10-14", "month");
      expect(one.ok && one.data.map((m) => m.orders)).toEqual([1]);

      const prod = await fetchProductStats(ownerB, B, "2026-10-01", "2026-11-30", "month");
      if (!prod.ok) throw new Error("prod");
      expect(prod.data.map((p) => [p.start, p.productName, p.quantity])).toEqual([
        ["2026-11-01", "Stavka b F067", 2],
        ["2026-10-01", "Stavka a F067", 4], // odbijena porudžbina ne ulazi u količine proizvoda
        ["2026-10-01", "Stavka b F067", 2],
      ]);
    }, 90_000);

    it("test_AS_142_stats_are_counted_once_even_if_status_is_replayed", async () => {
      const id = await mkOrder(A, tblA, [["Idem F067", 1]]);
      const base = (await productRows(admin, A)).filter((r: { product_name: string }) => r.product_name === "Idem F067");
      expect(base).toHaveLength(0);
      await finishAt(id, "served", "2026-09-10T10:00:00Z", "2026-09-10T10:02:00Z");
      // ponovljeno "isto stanje", pa vraćanje unazad i ponovo posluženo (servisna sesija nema ograničenja prelaza)
      await admin.from("orders").update({ status: "served" }).eq("id", id);
      await admin.from("orders").update({ status: "ready" }).eq("id", id);
      await admin.from("orders").update({ status: "served" }).eq("id", id);
      const row = (await productRows(admin, A)).find((r: { product_name: string; day: string }) => r.product_name === "Idem F067" && r.day === "2026-09-10");
      expect(row?.quantity).toBe(1);
      const v = (await venueRows(admin, A)).find((r: { day: string }) => r.day === "2026-09-10");
      expect(v).toMatchObject({ orders_count: 1, served_count: 1, serve_seconds_sum: 120 });
    }, 60_000);

    it("test_AS_142_nobody_but_the_trigger_can_write_stats_and_owner_cannot_forge_counted_mark", async () => {
      const before = { v: await venueRows(admin, B), p: await productRows(admin, B) };
      for (const c of [ownerB, staffA, ownerA]) {
        const ins = await c.from("daily_venue_stats").insert({ venue_id: c === ownerB ? B : A, day: "2020-01-01", orders_count: 99 });
        expect(ins.error).not.toBeNull();
        const insP = await c.from("daily_product_stats").insert({ venue_id: c === ownerB ? B : A, day: "2020-01-01", product_name: "x", quantity: 9 });
        expect(insP.error).not.toBeNull();
        const upd = await c.from("daily_venue_stats").update({ orders_count: 999 }).eq("venue_id", c === ownerB ? B : A).select();
        expect(upd.error !== null || (upd.data ?? []).length === 0).toBe(true);
        const del = await c.from("daily_venue_stats").delete().eq("venue_id", c === ownerB ? B : A).select();
        expect(del.error !== null || (del.data ?? []).length === 0).toBe(true);
        const delP = await c.from("daily_product_stats").delete().eq("venue_id", c === ownerB ? B : A).select();
        expect(delP.error !== null || (delP.data ?? []).length === 0).toBe(true);
      }
      expect(await venueRows(admin, B)).toEqual(before.v);
      expect(await productRows(admin, B)).toEqual(before.p);
      // vlasnik ne može da "poništi" oznaku ubrojano pa ponovo broji
      const id = await mkOrder(A, tblA, [["Forge F067", 1]]);
      for (const s of ["accepted", "preparing", "ready", "served"]) await ownerA.rpc("set_order_status", { p_order_id: id, p_new_status: s });
      const mark = (await admin.from("orders").select("stats_counted_at").eq("id", id).single()).data!.stats_counted_at;
      expect(mark).not.toBeNull();
      await ownerA.from("orders").update({ stats_counted_at: null }).eq("id", id);
      expect((await admin.from("orders").select("stats_counted_at").eq("id", id).single()).data!.stats_counted_at).toBe(mark);
    }, 60_000);

    it("test_AS_142_read_access_only_owner_of_that_venue_and_superadmin", async () => {
      expect((await venueRows(ownerA, A)).length).toBeGreaterThan(0);
      expect(await venueRows(staffA, A)).toEqual([]); // zaposleni ne čita statistiku
      expect(await productRows(staffA, A)).toEqual([]);
      expect(await venueRows(ownerB, A)).toEqual([]); // tuđi lokal
      expect(await productRows(ownerA, B)).toEqual([]);
      expect((await venueRows(superC, A)).length).toBeGreaterThan(0);
      expect((await venueRows(superC, B)).length).toBeGreaterThan(0);
      const anon: Client = createClient(url!, anonKey!, liveOpts);
      const r = await anon.from("daily_venue_stats").select("*").eq("venue_id", A);
      expect(r.error !== null || (r.data ?? []).length === 0).toBe(true);
      // zaposleni dobija prazan rezultat kroz lib (RLS), ne tuđe podatke
      const viaLib = await fetchVenueStats(staffA, A, "2020-01-01", "2030-01-01", "week");
      expect(viaLib).toEqual({ ok: true, data: [] });
    }, 60_000);

    it("test_AS_153_deleting_venue_removes_its_stats_and_other_venue_is_untouched", async () => {
      const C = await mkVenue("C");
      const t = (await admin.from("tables").insert({ venue_id: C, number: 1, name: "Sto C" }).select("id").single()).data!.id;
      const id = await mkOrder(C, t, [["Brisi F067", 1]]);
      await admin.from("orders").update({ status: "accepted" }).eq("id", id);
      await finishAt(id, "served", "2026-08-01T10:00:00Z", "2026-08-01T10:01:00Z");
      expect((await venueRows(admin, C)).length).toBe(1);
      const otherBefore = await venueRows(admin, B);
      await admin.from("orders").delete().eq("venue_id", C);
      await admin.from("tables").delete().eq("venue_id", C);
      expect((await admin.from("venues").delete().eq("id", C)).error).toBeNull();
      venueIds.splice(venueIds.indexOf(C), 1);
      expect(await venueRows(admin, C)).toEqual([]);
      expect(await productRows(admin, C)).toEqual([]);
      expect(await venueRows(admin, B)).toEqual(otherBefore);
    }, 60_000);
    });
