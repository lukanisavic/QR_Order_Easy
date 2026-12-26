// @vitest-environment node
// F013: živi integracioni test registracije vlasnika (prefiks test-).
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { registerOwner } from "@/lib/auth/register-owner";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
const opts = liveOpts;

describe.skipIf(!have)("F013 registracija vlasnika (živa baza)", () => {
  const admin = createClient((url ?? "http://localhost:54321"), (secret ?? "missing"), opts);
  const sfx = uniqueSuffix();
  const mk = (tag: string, over: object = {}) => ({
    username: `test.f13${tag}.${sfx}`.slice(0, 30),
    email: `test-f13-${tag}-${sfx}@example.invalid`,
    password: PASSWORD,
    venueName: `test-f13 ${tag} ${sfx}`,
    ...over,
  });
  const userIds: string[] = [];
  const venueIds: string[] = [];

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
    });
  });

  // Samo lokali ovog pokretanja (ostali testovi paralelno pišu u bazu).
  async function countVenues() {
    const { count } = await admin.from("venues").select("id", { count: "exact", head: true }).like("name", `test-f13 % ${sfx}`);
    return count ?? 0;
  }

  // Dokaz da korisnik nije napravljen bez listUsers: kreiranje sa tim emailom mora uspjeti (pa ga brišemo).
  async function expectNoUserWithEmail(email: string) {
    const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    expect(c.error).toBeNull();
    if (c.data.user) await admin.auth.admin.deleteUser(c.data.user.id);
  }

  it("test_AS_028_registered_account_is_confirmed_can_sign_in_and_venue_is_pending", async () => {
    const input = mk("a");
    const r = await registerOwner(admin, input);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    userIds.push(r.data.userId);
    venueIds.push(r.data.venueId);

    const { data: u } = await admin.auth.admin.getUserById(r.data.userId);
    expect(u.user?.email_confirmed_at).toBeTruthy();

    const anon = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
    const si = await anon.auth.signInWithPassword({ email: input.email, password: input.password });
    expect(si.error).toBeNull();

    const v = await admin.from("venues").select("name,status").eq("id", r.data.venueId).single();
    expect(v.data).toEqual({ name: input.venueName, status: "pending" });
    const p = await admin.from("profiles").select("role,username,venue_id").eq("id", r.data.userId).single();
    expect(p.data).toEqual({ role: "owner", username: input.username, venue_id: r.data.venueId });
  });

  it("test_AS_025_duplicate_username_is_rejected_case_insensitively_and_creates_nothing", async () => {
    const first = mk("b");
    const r1 = await registerOwner(admin, first);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    userIds.push(r1.data.userId);
    venueIds.push(r1.data.venueId);

    const before = await countVenues();
    const r2 = await registerOwner(admin, mk("b2", { username: first.username.toUpperCase() }));
    expect(r2).toEqual({ ok: false, error: "usernameTaken", field: "username" });
    expect(await countVenues()).toBe(before);
    await expectNoUserWithEmail(`test-f13-b2-${sfx}@example.invalid`);
  });

  it("test_AS_025_username_of_a_staff_member_is_also_taken", async () => {
    const owner = await registerOwner(admin, mk("s0"));
    expect(owner.ok).toBe(true);
    if (!owner.ok) return;
    userIds.push(owner.data.userId);
    venueIds.push(owner.data.venueId);
    const staffName = `test.f13st.${sfx}`.slice(0, 30);
    const su = await admin.auth.admin.createUser({ email: `test-f13-st-${sfx}@example.invalid`, password: PASSWORD, email_confirm: true });
    if (su.error) throw su.error;
    userIds.push(su.data.user!.id);
    const ins = await admin.from("profiles").insert({ id: su.data.user!.id, role: "staff", username: staffName, venue_id: owner.data.venueId });
    expect(ins.error).toBeNull();
    const r = await registerOwner(admin, mk("s1", { username: staffName }));
    expect(r).toMatchObject({ ok: false, error: "usernameTaken" });
  });

  it("test_AS_026_duplicate_email_is_rejected_and_creates_no_venue", async () => {
    const first = mk("c");
    const r1 = await registerOwner(admin, first);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    userIds.push(r1.data.userId);
    venueIds.push(r1.data.venueId);

    const before = await countVenues();
    const r2 = await registerOwner(admin, mk("c2", { email: first.email.toUpperCase() }));
    expect(r2).toEqual({ ok: false, error: "emailTaken", field: "email" });
    expect(await countVenues()).toBe(before);
  });

  it("test_AS_027_short_password_is_rejected_before_any_write", async () => {
    const before = await countVenues();
    const r = await registerOwner(admin, mk("d", { password: "kratko1" }));
    expect(r).toEqual({ ok: false, error: "passwordShort", field: "password" });
    expect(await countVenues()).toBe(before);
    await expectNoUserWithEmail(`test-f13-d-${sfx}@example.invalid`);
  });
});
