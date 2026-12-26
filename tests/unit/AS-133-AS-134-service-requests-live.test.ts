// @vitest-environment node
// F058: živi test rješavanja poziva i plaćanja (prave JWT sesije; baza je izvor istine).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { fetchOpenRequests, fetchRequestById } from "@/lib/staff/requests-query";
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
const opts = liveOpts;

describe.skipIf(!have)("F058 pozivi i plaćanje (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "", tblA = "", tblB = "";
  let staffA: Client, staffA2: Client, staffB: Client, emptyName: Client;
  const ids = { a: "", a2: "", b: "", empty: "" };
  const usernames = { empty: "" };

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () => admin.from("venues").insert({ name: `F058 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string, tag: string, display_name: string) {
    const email = `test-f058-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const username = `f058${tag}.${sfx}`;
    const ins = await admin.from("profiles").insert({ id: data.user.id, role: "staff", username, venue_id, display_name });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, opts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return { client: c, id: data.user.id as string, username };
  }
  async function mkReq(venue: string, table: string, kind = "waiter") {
    const { data, error } = await admin.from("service_requests").insert({ venue_id: venue, table_id: table, device_token: "dev-f058-aaaaaaaa", kind }).select("id").single();
    if (error || !data) throw error;
    return data.id as string;
  }
  const row = async (id: string) => (await admin.from("service_requests").select("*").eq("id", id).single()).data!;
  const resolveAs = (c: Client, id: string, extra: Record<string, unknown> = {}) =>
    c.from("service_requests").update({ resolved_at: new Date().toISOString(), ...extra }).eq("id", id).is("resolved_at", null).select("id");

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    const sa = await mkUser(A, "sa", "Marko Konobar"); staffA = sa.client; ids.a = sa.id;
    const sa2 = await mkUser(A, "sa2", "Jovana"); staffA2 = sa2.client; ids.a2 = sa2.id;
    const sb = await mkUser(B, "sb", "Tuđi"); staffB = sb.client; ids.b = sb.id;
    const se = await mkUser(A, "se", "   "); emptyName = se.client; ids.empty = se.id; usernames.empty = se.username;
    tblA = (await admin.from("tables").insert({ venue_id: A, number: 1, name: "Sto A" }).select("id").single().throwOnError()).data!.id;
    tblB = (await admin.from("tables").insert({ venue_id: B, number: 1, name: "Sto B" }).select("id").single().throwOnError()).data!.id;
  }, 60_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) {
        await step(admin.from("service_requests").delete().eq("venue_id", v));
        await step(admin.from("tables").delete().eq("venue_id", v));
      }
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_133_staff_reads_open_requests_with_table_name_and_kind_only_for_own_venue", async () => {
    const r1 = await mkReq(A, tblA, "pay_card");
    const rb = await mkReq(B, tblB, "waiter");
    const list = await fetchOpenRequests(staffA as never, A);
    const mine = list.find((r) => r.id === r1);
    expect(mine).toMatchObject({ table_name: "Sto A", kind: "pay_card", resolved_at: null, venue_id: A });
    expect(list.some((r) => r.id === rb)).toBe(false);
    expect(await fetchRequestById(staffA as never, A, rb)).toBeNull();
  });

  it("test_AS_134_resolve_records_who_and_when_and_second_resolver_gets_zero_rows", async () => {
    const id = await mkReq(A, tblA);
    const first = await resolveAs(staffA, id);
    expect(first.error).toBeNull();
    expect(first.data).toHaveLength(1);
    const r = await row(id);
    expect(r.resolved_by).toBe(ids.a);
    expect(r.resolved_by_name).toBe("Marko Konobar");
    expect(r.resolved_at).not.toBeNull();
    const second = await resolveAs(staffA2, id);
    expect(second.error).toBeNull();
    expect(second.data).toHaveLength(0);
    expect((await row(id)).resolved_by).toBe(ids.a);
  });

  it("test_AS_134_forged_resolver_and_time_are_overwritten_by_database", async () => {
    const id = await mkReq(A, tblA);
    const res = await resolveAs(staffA, id, { resolved_by: ids.a2, resolved_by_name: "Lažno ime", resolved_at: "2001-01-01T00:00:00Z" });
    expect(res.error).toBeNull();
    const r = await row(id);
    expect(r.resolved_by).toBe(ids.a);
    expect(r.resolved_by_name).toBe("Marko Konobar");
    expect(Date.parse(r.resolved_at)).toBeGreaterThan(Date.parse("2020-01-01"));
  });

  it("test_AS_134_empty_display_name_falls_back_to_username", async () => {
    const id = await mkReq(A, tblA);
    expect((await resolveAs(emptyName, id)).error).toBeNull();
    expect((await row(id)).resolved_by_name).toBe(usernames.empty);
  });

  it("test_AS_134_resolved_request_cannot_be_reopened_or_taken_over", async () => {
    const id = await mkReq(A, tblA);
    await resolveAs(staffA, id);
    const before = await row(id);
    for (const patch of [{ resolved_at: null }, { resolved_by: ids.a2 }, { resolved_by_name: "Neko drugi" }, { resolved_at: new Date().toISOString() }]) {
      const r = await staffA2.from("service_requests").update(patch).eq("id", id).select("id");
      expect(r.error?.code ?? "no-error").toBe("42501");
    }
    const after = await row(id);
    expect(after.resolved_at).toBe(before.resolved_at);
    expect(after.resolved_by).toBe(before.resolved_by);
    expect(after.resolved_by_name).toBe(before.resolved_by_name);
  });

  it("test_AS_134_open_request_cannot_get_resolver_without_being_resolved_and_identity_is_immutable", async () => {
    const id = await mkReq(A, tblA, "waiter");
    const a = await staffA.from("service_requests").update({ resolved_by: ids.a }).eq("id", id).select("id");
    expect(a.error?.code).toBe("42501");
    for (const patch of [{ kind: "pay_cash" }, { table_id: tblB }, { created_at: "2001-01-01T00:00:00Z" }, { device_token: "dev-xxxxxxxx" }]) {
      const r = await staffA.from("service_requests").update(patch).eq("id", id).select("id");
      expect(r.error?.code ?? "no-error").toBe("42501");
    }
    const r = await row(id);
    expect(r).toMatchObject({ kind: "waiter", table_id: tblA, resolved_at: null, resolved_by: null, resolved_by_name: null });
  });

  it("test_AS_134_staff_of_another_venue_cannot_resolve_and_nothing_else_changes", async () => {
    const id = await mkReq(A, tblA);
    const other = await mkReq(A, tblA, "pay_cash");
    const res = await resolveAs(staffB, id);
    expect(res.error).toBeNull();
    expect(res.data).toHaveLength(0);
    expect((await row(id)).resolved_at).toBeNull();
    expect((await row(other)).resolved_at).toBeNull();
  });
});
