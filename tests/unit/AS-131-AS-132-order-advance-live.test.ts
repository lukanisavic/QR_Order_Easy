// @vitest-environment node
// F057: živi test prihvatanja/odbijanja (prave JWT sesije; baza je izvor istine).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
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

describe.skipIf(!have)("F057 pomjeranje statusa (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "", tblA = "";
  let staffA: Client, staffB: Client;
  let staffAId = "", staffAName = "";

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () =>
      admin.from("venues").insert({ name: `F057 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string, tag: string, display_name: string) {
    const email = `test-f057-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const username = `f057${tag}.${sfx}`;
    const ins = await admin.from("profiles").insert({ id: data.user.id, role: "staff", username, venue_id, display_name });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, opts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return { client: c, id: data.user.id as string, username };
  }
  async function mkOrder(venue: string, table: string) {
    const { data, error } = await admin
      .from("orders")
      .insert({ venue_id: venue, table_id: table, device_token: "dev-f057-aaaaaaaa" })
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

  it("test_AS_131_status_goes_only_forward_step_by_step_and_served_records_who_served", async () => {
    const id = await mkOrder(A, tblA);
    // preskakanje i vraćanje
    for (const bad of ["preparing", "ready", "served", "pending"]) {
      expect((await setStatus(staffA, id, bad)).data).toMatchObject({ ok: false, error: "invalid_transition" });
    }
    expect((await setStatus(staffA, id, "accepted")).data).toMatchObject({ ok: true });
    expect((await setStatus(staffA, id, "ready")).data).toMatchObject({ ok: false, error: "invalid_transition" });
    expect((await setStatus(staffA, id, "preparing")).data).toMatchObject({ ok: true });
    expect((await setStatus(staffA, id, "accepted")).data).toMatchObject({ ok: false, error: "invalid_transition" });
    expect((await setStatus(staffA, id, "served")).data).toMatchObject({ ok: false, error: "invalid_transition" });
    expect((await setStatus(staffA, id, "ready")).data).toMatchObject({ ok: true });
    expect((await setStatus(staffA, id, "preparing")).data).toMatchObject({ ok: false, error: "invalid_transition" });
    expect((await row(id)).served_by).toBeNull();
    expect((await setStatus(staffA, id, "served")).data).toMatchObject({ ok: true });
    const r = await row(id);
    expect(r).toMatchObject({ status: "served", served_by: staffAId, served_by_name: staffAName });
    expect(r.served_at).not.toBeNull();
    // završeni status se ne mijenja
    for (const bad of ["ready", "rejected", "pending"]) {
      expect((await setStatus(staffA, id, bad, "x")).data).toMatchObject({ ok: false, error: "invalid_transition" });
    }
  }, 60_000);

  it("test_AS_131_second_staff_member_trying_same_step_is_refused_and_other_venue_untouched", async () => {
    const id = await mkOrder(A, tblA);
    const other = await mkOrder(A, tblA);
    expect((await setStatus(staffA, id, "accepted")).data).toMatchObject({ ok: true });
    expect((await setStatus(staffA, id, "preparing")).data).toMatchObject({ ok: true });
    expect((await setStatus(staffA, id, "preparing")).data).toMatchObject({ ok: false, error: "invalid_transition" });
    // zaposleni tuđeg lokala ne vidi porudžbinu
    expect((await setStatus(staffB, id, "ready")).data).toMatchObject({ ok: false, error: "not_found" });
    expect((await row(id)).status).toBe("preparing");
    expect((await row(other)).status).toBe("pending");
  }, 60_000);

  it("test_AS_132_other_staff_panel_session_receives_status_change_within_2_seconds", async () => {
    const id = await mkOrder(A, tblA);
    const sb = await mkUser(A, "sc", "Drugi Konobar");
    const watcher = sb.client;
    const { data: sess } = await watcher.auth.getSession();
    await watcher.realtime.setAuth(sess.session!.access_token);
    let seenAt = 0;
    let dbReady = false; // Realtime javlja sistemskom porukom kad je pretplata na promjene baze stvarno aktivna
    const ch = watcher
      .channel(`f057-${sfx}`)
      .on("system", {}, (p: { extension?: string; status?: string }) => {
        if (p.extension === "postgres_changes" && p.status === "ok") dbReady = true;
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `venue_id=eq.${A}` }, (p) => {
        if ((p.new as { id?: string; status?: string }).id === id && (p.new as { status?: string }).status === "accepted") seenAt = Date.now();
      });
    await new Promise<void>((res, rej) => {
      const t = setTimeout(() => rej(new Error("pretplata nije uspjela")), 30_000);
      ch.subscribe((st) => {
        if (st === "SUBSCRIBED") { clearTimeout(t); res(); }
      });
    });
    await vi.waitFor(() => expect(dbReady).toBe(true), { timeout: 30_000, interval: 100 });
    await new Promise((r) => setTimeout(r, 1_000));
    const sentAt = Date.now();
    expect((await setStatus(staffA, id, "accepted")).data).toMatchObject({ ok: true });
    await vi.waitFor(() => expect(seenAt).toBeGreaterThan(0), { timeout: 10_000, interval: 50 });
    expect(seenAt - sentAt).toBeLessThan(2_000);
    await watcher.removeChannel(ch);
  }, 60_000);
});
