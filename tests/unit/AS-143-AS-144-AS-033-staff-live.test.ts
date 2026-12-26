// @vitest-environment node
// F063: živi integracioni test — vlasnik dodaje zaposlenog, jedinstvenost imena, prijava zaposlenog (prefiks test-).
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { login } from "@/lib/auth/login";
import { registerOwner } from "@/lib/auth/register-owner";
import { createStaff, staffEmail } from "@/lib/auth/staff";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();
const STAFF_PASSWORD = randomPassword();

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);

describe.skipIf(!have)("F063 zaposleni (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const anon = () => createClient(url ?? "http://localhost:54321", anonKey ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const userIds: string[] = [];
  const venueIds: string[] = [];
  const mkOwner = async (tag: string) => {
    const r = await registerOwner(admin, { username: `test.f63${tag}.${sfx}`.slice(0, 30), email: `test-f63-${tag}-${sfx}@example.invalid`, password: PASSWORD, venueName: `test-f63 ${tag} ${sfx}` });
    if (!r.ok) throw new Error(`owner ${r.error}`);
    userIds.push(r.data.userId);
    venueIds.push(r.data.venueId);
    return r.data;
  };
  const staffName = (tag: string) => `test.f63s${tag}.${sfx}`.slice(0, 30);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
    });
  });

  it("test_AS_143_AS_033_owner_adds_staff_with_username_and_password_only_and_staff_signs_in", async () => {
    const o = await mkOwner("a");
    const name = staffName("a");
    const r = await createStaff(admin, { venueId: o.venueId }, { username: name, password: STAFF_PASSWORD });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    userIds.push(r.data.userId);

    const p = await admin.from("profiles").select("role,username,venue_id,display_name").eq("id", r.data.userId).single();
    expect(p.data).toEqual({ role: "staff", username: name, venue_id: o.venueId, display_name: name });
    const u = await admin.auth.admin.getUserById(r.data.userId);
    expect(u.data.user?.email).toBe(`${name}@staff.qr-order-easy.invalid`);
    expect(u.data.user?.email_confirmed_at).toBeTruthy();

    // AS-033: prijava korisničkim imenom + lozinkom (isti tok kao ekran prijave, bez emaila)
    const client = anon();
    const l = await login(admin, (c) => client.auth.signInWithPassword(c), { identifier: name, password: STAFF_PASSWORD });
    expect(l.ok).toBe(true);
    const me = await client.from("profiles").select("role,venue_id").eq("id", r.data.userId).single();
    expect(me.data).toEqual({ role: "staff", venue_id: o.venueId });
    const bad = await login(admin, (c) => anon().auth.signInWithPassword(c), { identifier: name, password: "Pogresna-123" });
    expect(bad).toEqual({ ok: false, error: "invalidCredentials" });
  });

  it("test_AS_144_username_is_unique_across_platform_case_insensitive_and_nothing_is_created", async () => {
    const o1 = await mkOwner("b1");
    const o2 = await mkOwner("b2");
    const name = staffName("b");
    const first = await createStaff(admin, { venueId: o1.venueId }, { username: name, password: STAFF_PASSWORD });
    expect(first.ok).toBe(true);
    if (first.ok) userIds.push(first.data.userId);
    const count = async () => (await admin.from("profiles").select("id", { count: "exact", head: true }).in("venue_id", [o1.venueId, o2.venueId])).count;
    const before = await count();

    // isto ime u DRUGOM lokalu, drugo pisanje slova, ime vlasnika
    for (const taken of [name, name.toUpperCase(), `test.f63b1.${sfx}`.slice(0, 30)]) {
      expect(await createStaff(admin, { venueId: o2.venueId }, { username: taken, password: STAFF_PASSWORD })).toEqual({ ok: false, error: "usernameTaken", field: "username" });
    }
    expect(await count()).toBe(before);
  });

  it("test_AS_144_fresh_auth_user_without_profile_is_not_stolen_and_old_orphan_lookup_is_service_only", async () => {
    const o = await mkOwner("o1");
    const name = staffName("o");
    // nalog tek kreiran bez profila (npr. dodavanje je u toku): ne smije se obrisati, ime ostaje zauzeto
    const fresh = await admin.auth.admin.createUser({ email: staffEmail(name), password: STAFF_PASSWORD, email_confirm: true });
    expect(fresh.error).toBeNull();
    userIds.push(fresh.data.user!.id);
    expect(await createStaff(admin, { venueId: o.venueId }, { username: name, password: STAFF_PASSWORD })).toEqual({ ok: false, error: "usernameTaken", field: "username" });
    expect((await admin.auth.admin.getUserById(fresh.data.user!.id)).data.user).not.toBeNull();
    expect((await admin.rpc("orphan_auth_user_id", { p_email: staffEmail(name) })).data).toBeNull(); // mlađi od minute
    // nalog s profilom nije siroče, a primjena nije dozvoljena anon ulozi
    const real = await createStaff(admin, { venueId: o.venueId }, { username: staffName("p"), password: STAFF_PASSWORD });
    expect(real.ok).toBe(true);
    if (real.ok) userIds.push(real.data.userId);
    expect((await admin.rpc("orphan_auth_user_id", { p_email: staffEmail(staffName("p")) })).data).toBeNull();
    expect((await anon().rpc("orphan_auth_user_id", { p_email: staffEmail(name) })).error).not.toBeNull();
  });

  it("test_AS_143_side_effects_other_venue_unchanged_and_owner_rls_sees_only_own_staff", async () => {
    const o1 = await mkOwner("c1");
    const o2 = await mkOwner("c2");
    const before = (await admin.from("profiles").select("id").eq("venue_id", o2.venueId)).data?.length;
    const r = await createStaff(admin, { venueId: o1.venueId }, { username: staffName("c"), password: STAFF_PASSWORD });
    expect(r.ok).toBe(true);
    if (r.ok) userIds.push(r.data.userId);
    expect((await admin.from("profiles").select("id").eq("venue_id", o2.venueId)).data?.length).toBe(before);

    const c2 = anon();
    await c2.auth.signInWithPassword({ email: `test-f63-c2-${sfx}@example.invalid`, password: PASSWORD });
    const seen = await c2.from("profiles").select("username").eq("role", "staff");
    expect(seen.data).toEqual([]);
  });

  it("test_AS_143_failure_branches_invalid_and_forbidden_write_nothing", async () => {
    const o = await mkOwner("d");
    const before = (await admin.from("profiles").select("id", { count: "exact", head: true }).eq("venue_id", o.venueId)).count;
    expect(await createStaff(admin, { venueId: o.venueId }, { username: "x", password: STAFF_PASSWORD })).toMatchObject({ ok: false, error: "usernameInvalid" });
    expect(await createStaff(admin, { venueId: o.venueId }, { username: staffName("d"), password: "kratko" })).toMatchObject({ ok: false, error: "passwordShort" });
    expect(await createStaff(admin, null, { username: staffName("d"), password: STAFF_PASSWORD })).toEqual({ ok: false, error: "forbidden" });
    expect((await admin.from("profiles").select("id", { count: "exact", head: true }).eq("venue_id", o.venueId)).count).toBe(before);
    // nalog nije ostao: ime je i dalje slobodno
    const ok = await createStaff(admin, { venueId: o.venueId }, { username: staffName("d"), password: STAFF_PASSWORD });
    expect(ok.ok).toBe(true);
    if (ok.ok) userIds.push(ok.data.userId);
  });

  it("test_AS_144_owner_registration_with_reserved_staff_domain_fails_while_staff_name_still_works", async () => {
    const o = await mkOwner("e");
    const name = staffName("e");
    const owners = async () => (await admin.from("venues").select("id", { count: "exact", head: true }).like("name", `test-f63 res ${sfx}%`)).count;
    const before = await owners();
    for (const email of [staffEmail(name), staffEmail(name).toUpperCase()]) {
      const r = await registerOwner(admin, { username: `test.f63r.${sfx}`.slice(0, 30), email, password: PASSWORD, venueName: `test-f63 res ${sfx}` });
      expect(r).toEqual({ ok: false, error: "emailReserved", field: "email" });
    }
    expect(await owners()).toBe(before);
    // nalog nije kreiran, pa ime zaposlenog ostaje slobodno
    const ok = await createStaff(admin, { venueId: o.venueId }, { username: name, password: STAFF_PASSWORD });
    expect(ok.ok).toBe(true);
    if (ok.ok) userIds.push(ok.data.userId);
  });

  // F178 (AS-144): javna registracija (auth.signUp) mora biti isključena, inače bi neko izvana mogao zauzeti ime zaposlenog.
  // F200: prekidač je na živom projektu isključen (2026-12-25), pa uključena registracija više nije razlog za preskakanje nego greška.
  it("test_AS_144_public_signup_with_staff_domain_is_refused_while_admin_created_staff_works", async () => {
    const settings = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey! } }).then((r) => r.json() as Promise<{ disable_signup?: boolean }>);
    expect(settings.disable_signup, 'AS-144: javna registracija je ponovo uključena na Supabase projektu; isključi "Allow new users to sign up" (repo: supabase/config.toml enable_signup=false)').toBe(true);
    const name = staffName("f");
    const r = await anon().auth.signUp({ email: staffEmail(name), password: STAFF_PASSWORD });
    expect(r.error).not.toBeNull();
    expect(r.data.user).toBeNull();
    const o = await mkOwner("f");
    const ok = await createStaff(admin, { venueId: o.venueId }, { username: name, password: STAFF_PASSWORD });
    expect(ok.ok).toBe(true); // ime je ostalo slobodno za admin API
    if (ok.ok) userIds.push(ok.data.userId);
  });
});
