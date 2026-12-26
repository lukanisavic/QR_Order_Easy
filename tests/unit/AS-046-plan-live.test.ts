// @vitest-environment node
// F133 (M3 scrutiny 2. prolaz, FU 2 i 4): promjena plana lokala protiv PRAVE baze (pravi UPDATE ... .in("status", ...) iz makePlanDeps)
// i opozvana sesija na nivou podataka (stari access token ne smije pisati ni čitati).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { changeVenuePlan } from "@/lib/admin/venue-plan";
import { makePlanDeps } from "@/lib/admin/venue-plan-deps";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);

describe.skipIf(!have)("F133 plan lokala i opoziv sesije (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const userIds: string[] = [];
  const venueIds: string[] = [];
  let supDb: SupabaseClient;
  let ownerId = "";
  let ownerEmail = "";
  let ownerVenue = "";

  const mkVenue = async (status: string, extra: Record<string, unknown> = {}) => {
    const r = await admin.from("venues").insert({ name: `test-f133 ${sfx} ${venueIds.length}`, status, trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString(), ...extra }).select("id").single();
    if (r.error) throw new Error(`venue: ${r.error.code}`);
    venueIds.push(r.data.id as string);
    return r.data.id as string;
  };
  const mkUser = async (tag: string, role: "owner" | "superadmin", venueId: string | null) => {
    const email = `test-f133-${tag}-${sfx}@example.invalid`;
    const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    if (c.error || !c.data.user) throw new Error(`user ${tag}`);
    userIds.push(c.data.user.id);
    const p = await admin.from("profiles").insert({ id: c.data.user.id, role, username: `test.f133${tag}.${sfx}`.slice(0, 30), venue_id: venueId, display_name: tag });
    if (p.error) throw new Error(`profile ${tag}: ${p.error.code}`);
    return { id: c.data.user.id, email };
  };
  const signIn = async (email: string) => {
    const cl = createClient(url ?? "", anonKey ?? "", liveOpts);
    const s = await cl.auth.signInWithPassword({ email, password: PASSWORD });
    expect(s.error).toBeNull();
    return { cl, token: s.data.session!.access_token };
  };
  const status = async (id: string) => (await admin.from("venues").select("status, paid_until").eq("id", id).single().throwOnError()).data as { status: string; paid_until: string | null };
  const plan = (input: unknown, stale?: { status: string; paid_until: string | null }) => {
    const deps = makePlanDeps(supDb, async () => true);
    if (stale) deps.getVenue = async () => ({ data: stale, error: null });
    return changeVenuePlan(deps, input);
  };
  const FAR = `${new Date().getUTCFullYear() + 3}-06-30`;
  const PAST = "2020-01-01";

  beforeAll(async () => {
    const sup = await mkUser("sup", "superadmin", null);
    supDb = (await signIn(sup.email)).cl;
    ownerVenue = await mkVenue("trial");
    const o = await mkUser("own", "owner", ownerVenue);
    ownerId = o.id;
    ownerEmail = o.email;
  }, 90_000);
  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of userIds) await step(admin.from("profiles").delete().eq("id", id));
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  }, 60_000);

  it("test_AS_046_real_db_stale_tab_enable_on_active_venue_keeps_it_active", async () => {
    const id = await mkVenue("active", { paid_until: FAR });
    // kartica je mislila da je "disabled" (zastarjelo čitanje); pravi UPDATE ... IN ('disabled') ne smije pogoditi red
    const r = await plan({ venueId: id, change: "enable" }, { status: "disabled", paid_until: FAR });
    expect(r).toEqual({ ok: false, error: "notChangeable" });
    expect(await status(id)).toEqual({ status: "active", paid_until: FAR });
  });
  it("test_AS_046_real_db_markpaid_and_disable_on_disabled_venue_are_not_changeable_and_untouched", async () => {
    const id = await mkVenue("disabled");
    expect(await plan({ venueId: id, change: "markPaid", paidUntil: FAR })).toEqual({ ok: false, error: "notChangeable" });
    expect(await plan({ venueId: id, change: "disable" })).toEqual({ ok: false, error: "notChangeable" });
    // zastarjelo čitanje ("trial") ne smije probiti pravi guard
    expect(await plan({ venueId: id, change: "disable" }, { status: "trial", paid_until: null })).toEqual({ ok: false, error: "notChangeable" });
    expect(await plan({ venueId: id, change: "markPaid", paidUntil: FAR }, { status: "active", paid_until: null })).toEqual({ ok: false, error: "notChangeable" });
    expect(await status(id)).toEqual({ status: "disabled", paid_until: null });
  });
  it("test_AS_046_real_db_enable_gives_trial_for_expired_paid_until_and_active_for_future", async () => {
    const expired = await mkVenue("disabled", { paid_until: PAST });
    expect(await plan({ venueId: expired, change: "enable" })).toEqual({ ok: true, change: "enable" });
    expect((await status(expired)).status).toBe("trial");
    const future = await mkVenue("disabled", { paid_until: FAR });
    expect(await plan({ venueId: future, change: "enable" })).toEqual({ ok: true, change: "enable" });
    expect((await status(future)).status).toBe("active");
  });
  it("test_AS_049_real_db_past_paid_until_rejected_and_future_accepted_without_other_changes", async () => {
    const id = await mkVenue("trial");
    expect(await plan({ venueId: id, change: "markPaid", paidUntil: PAST })).toEqual({ ok: false, error: "invalidDate" });
    expect(await status(id)).toEqual({ status: "trial", paid_until: null });
    expect(await plan({ venueId: id, change: "markPaid", paidUntil: FAR })).toEqual({ ok: true, change: "markPaid" });
    expect(await status(id)).toEqual({ status: "active", paid_until: FAR });
    expect(await plan({ venueId: id, change: "disable" })).toEqual({ ok: true, change: "disable" });
    expect((await status(id)).status).toBe("disabled");
  });

  it("test_AS_040_revoked_session_old_access_token_cannot_write_or_read_at_data_layer", async () => {
    const { cl, token } = await signIn(ownerEmail);
    void cl;
    const rest = (path: string, init: RequestInit = {}) =>
      fetch(`${url}/rest/v1/${path}`, { ...init, headers: { apikey: anonKey!, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers ?? {}) } });
    // kontrola: prije opoziva isti token PIŠE i ČITA
    const ok = await rest("categories", { method: "POST", body: JSON.stringify({ venue_id: ownerVenue, name: "prije" }) });
    expect(ok.status).toBe(201);
    const readOk = await rest(`categories?venue_id=eq.${ownerVenue}&select=id`);
    expect(readOk.status).toBe(200);
    expect(((await readOk.json()) as unknown[]).length).toBe(1);

    // isti poziv koji koristi admin reset lozinke
    const rev = await admin.rpc("revoke_user_sessions", { p_user_id: ownerId });
    expect(rev.error).toBeNull();

    const bad = await rest("categories", { method: "POST", body: JSON.stringify({ venue_id: ownerVenue, name: "poslije" }) });
    expect([401, 403]).toContain(bad.status);
    const readBad = await rest(`categories?venue_id=eq.${ownerVenue}&select=id`);
    expect(readBad.status).toBe(200);
    expect(await readBad.json()).toEqual([]); // red postoji (kontrola gore), ali stari token ga više ne vidi
    const rows = await admin.from("categories").select("name").eq("venue_id", ownerVenue);
    expect(rows.data?.map((r) => r.name)).toEqual(["prije"]);
  });
  it("test_AS_046_real_db_enable_with_expired_trial_end_stores_fresh_trial_end", async () => {
    const id = await mkVenue("disabled", { trial_ends_at: "2020-01-01T00:00:00Z" });
    expect(await plan({ venueId: id, change: "enable" })).toEqual({ ok: true, change: "enable" });
    const r = await admin.from("venues").select("status, trial_ends_at").eq("id", id).single();
    expect(r.data?.status).toBe("trial");
    expect(Date.parse(r.data!.trial_ends_at as string)).toBeGreaterThan(Date.now() + 25 * 86_400_000);
  });

  it("test_AS_040_revoked_session_old_token_cannot_upload_to_storage_but_guest_reads_public_image", async () => {
    const v = await mkVenue("trial");
    const u = await mkUser("stor", "owner", v);
    const { token } = await signIn(u.email);
    const path = `${v}/categories/f194-${sfx}.png`;
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const up = (name: string) =>
      fetch(`${url}/storage/v1/object/venue-images/${name}`, { method: "POST", headers: { apikey: anonKey!, Authorization: `Bearer ${token}`, "Content-Type": "image/png" }, body: png });
    try {
      const ok = await up(path);
      expect(ok.status).toBe(200); // kontrola: prije opoziva upload radi
      const rev = await admin.rpc("revoke_user_sessions", { p_user_id: u.id });
      expect(rev.error).toBeNull();
      const bad = await up(`${v}/categories/f194-${sfx}-poslije.png`);
      expect([400, 401, 403]).toContain(bad.status);
      const upd = await fetch(`${url}/storage/v1/object/venue-images/${path}`, { method: "PUT", headers: { apikey: anonKey!, Authorization: `Bearer ${token}`, "Content-Type": "image/png" }, body: png });
      expect([400, 401, 403, 404]).toContain(upd.status);
      const del = await fetch(`${url}/storage/v1/object/venue-images/${path}`, { method: "DELETE", headers: { apikey: anonKey!, Authorization: `Bearer ${token}` } });
      expect([400, 401, 403, 404]).toContain(del.status);
      // gost (bez tokena) i dalje cita javnu sliku
      const pub = await fetch(`${url}/storage/v1/object/public/venue-images/${path}`);
      expect(pub.status).toBe(200);
      const still = await admin.storage.from("venue-images").list(`${v}/categories`);
      expect(still.data?.map((o) => o.name)).toEqual([`f194-${sfx}.png`]);
    } finally {
      expect.soft((await admin.storage.from("venue-images").remove([path, `${v}/categories/f194-${sfx}-poslije.png`])).error, "čišćenje slike").toBeNull();
    }
  });
});
