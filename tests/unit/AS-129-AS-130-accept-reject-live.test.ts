// @vitest-environment node
// F056: živi test prihvatanja/odbijanja (prave JWT sesije; baza je izvor istine).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
const opts = liveOpts;

describe.skipIf(!have)("F056 prihvatanje i odbijanje (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "", tblA = "";
  let staffA: Client, staffB: Client;
  let staffAId = "", staffAName = "";

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () =>
      admin.from("venues").insert({ name: `F056 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string, tag: string, display_name: string) {
    const email = `test-f056-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const username = `f056${tag}.${sfx}`;
    const ins = await admin.from("profiles").insert({ id: data.user.id, role: "staff", username, venue_id, display_name });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, opts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return { client: c, id: data.user.id as string, username };
  }
  async function mkOrder(venue: string, table: string) {
    const { data, error } = await admin
      .from("orders")
      .insert({ venue_id: venue, table_id: table, device_token: "dev-f056-aaaaaaaa" })
      .select("id").single();
    if (error || !data) throw error;
    return data.id as string;
  }
  const row = async (id: string) => (await admin.from("orders").select("*").eq("id", id).single()).data!;
  const setStatus = (c: Client, id: string, status: string, reason?: string) =>
    c.rpc("set_order_status", { p_order_id: id, p_new_status: status, ...(reason !== undefined ? { p_reason: reason } : {}) });

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    staffAName = "Marko Konobar";
    const sa = await mkUser(A, "sa", staffAName); staffA = sa.client; staffAId = sa.id;
    staffB = (await mkUser(B, "sb", "Tuđi")).client;
    tblA = (await admin.from("tables").insert({ venue_id: A, number: 1, name: "Sto A" }).select("id").single().throwOnError()).data!.id;
  }, 60_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) {
        await step(admin.from("orders").delete().eq("venue_id", v));
        await step(admin.from("tables").delete().eq("venue_id", v));
      }
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_129_accept_records_which_staff_member_accepted_with_correct_name", async () => {
    const id = await mkOrder(A, tblA);
    const other = await mkOrder(A, tblA);
    const r = await setStatus(staffA, id, "accepted");
    expect(r.data).toMatchObject({ ok: true });
    const o = await row(id);
    expect(o.status).toBe("accepted");
    expect(o.accepted_by).toBe(staffAId);
    expect(o.accepted_by_name).toBe(staffAName);
    expect(o.accepted_at).not.toBeNull();
    expect((await row(other)).status).toBe("pending"); // druga porudžbina nije pogođena
  }, 30_000);

  it("test_AS_129_second_accept_is_invalid_transition_and_keeps_first_staff", async () => {
    const id = await mkOrder(A, tblA);
    await setStatus(staffA, id, "accepted");
    const again = await setStatus(staffA, id, "accepted");
    expect(again.data).toMatchObject({ ok: false, error: "invalid_transition" });
    expect((await row(id)).accepted_by).toBe(staffAId);
  }, 30_000);

  it("test_AS_129_staff_of_other_venue_cannot_accept_and_order_is_untouched", async () => {
    const id = await mkOrder(A, tblA);
    const r = await setStatus(staffB, id, "accepted");
    expect(r.data).toMatchObject({ ok: false, error: "not_found" });
    expect((await row(id)).status).toBe("pending");
  }, 30_000);

  it("test_AS_129_staff_cannot_change_own_display_name_so_accepted_name_cannot_be_faked", async () => {
    const upd = await staffA.from("profiles").update({ display_name: "Neko Drugi" }).eq("id", staffAId).select("id");
    expect(upd.error).not.toBeNull();
    const { data } = await admin.from("profiles").select("display_name").eq("id", staffAId).single();
    expect(data!.display_name).toBe(staffAName);
  }, 30_000);

  it("test_AS_129_blank_display_name_falls_back_to_username_and_service_key_can_still_rename", async () => {
    const u = await mkUser(A, "blank", "x");
    const set = await admin.from("profiles").update({ display_name: "   " }).eq("id", u.id);
    expect(set.error).toBeNull(); // servisni ključ smije mijenjati ime
    const id = await mkOrder(A, tblA);
    await setStatus(u.client, id, "accepted");
    const o = await row(id);
    expect(o.accepted_by).toBe(u.id);
    expect(o.accepted_by_name).toBe(u.username);
  }, 30_000);

  it("test_AS_130_reject_without_reason_is_refused_and_order_stays_pending", async () => {
    const id = await mkOrder(A, tblA);
    for (const reason of [undefined, "", "   "]) {
      const r = await setStatus(staffA, id, "rejected", reason);
      expect(r.data).toMatchObject({ ok: false, error: "reason_required" });
    }
    const o = await row(id);
    expect(o.status).toBe("pending");
    expect(o.reject_reason).toBeNull();
  }, 30_000);

  it("test_AS_130_reject_with_reason_stores_trimmed_reason_and_too_long_is_refused", async () => {
    const id = await mkOrder(A, tblA);
    expect((await setStatus(staffA, id, "rejected", "x".repeat(301))).data).toMatchObject({ ok: false, error: "reason_too_long" });
    const r = await setStatus(staffA, id, "rejected", "  Nema više  ");
    expect(r.data).toMatchObject({ ok: true });
    const o = await row(id);
    expect(o.status).toBe("rejected");
    expect(o.reject_reason).toBe("Nema više");
  }, 30_000);
});
