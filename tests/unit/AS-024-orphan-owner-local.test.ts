// @vitest-environment node
// F225: orphan_owner_auth_user_id odlučuje koji nalog registracija smije da obriše. Samo lokalni stek (nikad živa baza).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { registerOwner } from "@/lib/auth/register-owner";
import { randomPassword } from "../helpers/e2e-accounts";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { dangerousTestAllowed, localDbUrl } from "../helpers/local-stack";
import { psql } from "../helpers/local-psql";
import { loudCleanup } from "../helpers/loud-cleanup";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
// Bez dozvole za udaljenu bazu: starost naloga se namješta direktnim SQL-om, što postoji samo lokalno.
const run = dangerousTestAllowed(process.env) && localDbUrl(process.env) !== null && Boolean(anonKey && secret);
if (process.env.CI && !run) throw new Error("CI zahtijeva lokalni stek i ključeve za orphan testove");

describe.skipIf(!run)("orphan_owner_auth_user_id (lokalni stek)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const userIds: string[] = [];
  const venueIds: string[] = [];
  const password = randomPassword();
  const ownerEmail = `test-f225-owner-${sfx}@example.invalid`;
  const orphanEmail = `test-f225-orphan-${sfx}@example.invalid`;
  const freshEmail = `test-f225-fresh-${sfx}@example.invalid`;
  const staffEmail = `test-f225-${sfx}@staff.qr-order-easy.invalid`;
  let ownerId = "", orphanId = "", ownerClient: SupabaseClient;

  async function mkUser(email: string, old: boolean): Promise<string> {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw new Error(`createUser: ${error?.message ?? "no user"}`);
    const id = data.user.id;
    userIds.push(id);
    if (old) {
      expect(id).toMatch(/^[0-9a-f-]{36}$/);
      expect(psql(localDbUrl(process.env)!, `update auth.users set created_at = now() - interval '1 hour' where id = '${id}' returning id`)).toContain(id);
    }
    return id;
  }
  const lookup = (email: string) => admin.rpc("orphan_owner_auth_user_id", { p_email: email });
  const exists = async (id: string) => (await admin.auth.admin.getUserById(id)).data.user?.id === id;
  const reg = (email: string, tag: string) =>
    registerOwner(admin, { username: `test.f225${tag}.${sfx}`.slice(0, 30), email, password: randomPassword(), venueName: `test-f225 ${tag} ${sfx}` });

  beforeAll(async () => {
    const v = await admin.from("venues").insert({ name: `test-f225 ${sfx}`, status: "active" }).select("id").single();
    if (v.error) throw new Error(v.error.message);
    venueIds.push(v.data.id);
    ownerId = await mkUser(ownerEmail, true);
    const p = await admin.from("profiles").insert({ id: ownerId, role: "owner", username: `test.f225o.${sfx}`.slice(0, 30), venue_id: v.data.id, display_name: "F225" });
    expect(p.error).toBeNull();
    orphanId = await mkUser(orphanEmail, true);
    await mkUser(freshEmail, false);
    await mkUser(staffEmail, true);
    ownerClient = createClient(url!, anonKey!, liveOpts);
    expect((await ownerClient.auth.signInWithPassword({ email: ownerEmail, password })).error).toBeNull();
  });

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) {
        if (await exists(u)) await step(admin.auth.admin.deleteUser(u));
      }
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  });

  it("test_AS_024_old_account_without_profile_is_found_by_its_email", async () => {
    const r = await lookup(orphanEmail.toUpperCase());
    expect(r.error).toBeNull();
    expect(r.data).toBe(orphanId);
  });

  it("test_AS_024_old_account_with_profile_is_never_returned", async () => {
    const r = await lookup(ownerEmail);
    expect(r.error).toBeNull();
    expect(r.data).toBeNull();
  });

  it("test_AS_024_fresh_account_and_internal_staff_address_are_not_returned", async () => {
    for (const email of [freshEmail, staffEmail]) {
      const r = await lookup(email);
      expect(r.error).toBeNull();
      expect(r.data).toBeNull();
    }
  });

  it("test_AS_024_anon_and_signed_in_owner_cannot_call_the_lookup", async () => {
    for (const client of [createClient(url!, anonKey!, liveOpts), ownerClient]) {
      const r = await client.rpc("orphan_owner_auth_user_id", { p_email: orphanEmail });
      expect(r.error?.code).toBe("42501");
      expect(r.data).toBeNull();
    }
  });

  it("test_AS_024_registration_with_an_existing_owner_email_keeps_that_account", async () => {
    expect(await reg(ownerEmail, "a")).toEqual({ ok: false, error: "emailTaken", field: "email" });
    expect(await exists(ownerId)).toBe(true);
    expect((await createClient(url!, anonKey!, liveOpts).auth.signInWithPassword({ email: ownerEmail, password })).error).toBeNull();
  });

  it("test_AS_024_registration_replaces_an_old_account_without_profile", async () => {
    const r = await reg(orphanEmail, "b");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    venueIds.push(r.data.venueId);
    userIds.push(r.data.userId);
    expect(r.data.userId).not.toBe(orphanId);
    expect(await exists(orphanId)).toBe(false);
  });
});
