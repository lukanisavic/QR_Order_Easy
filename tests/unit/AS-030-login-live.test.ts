// @vitest-environment node
// F015: živi test prijave (prefiks test-).
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { login } from "@/lib/auth/login";
import { registerOwner } from "@/lib/auth/register-owner";
import { retryNet } from "../helpers/retry";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
const opts = liveOpts;

describe.skipIf(!have)("F015 prijava (živa baza)", () => {
  const admin = createClient((url ?? "http://localhost:54321"), (secret ?? "missing"), opts);
  const sfx = uniqueSuffix();
  const pw = PASSWORD;
  const ownerName = `test.f15o.${sfx}`.slice(0, 30);
  const ownerEmail = `test-f15-o-${sfx}@example.invalid`;
  const staffName = `test.f15s.${sfx}`.slice(0, 30);
  const adminName = `test.f15a.${sfx}`.slice(0, 30);
  const adminEmail = `test-f15-a-${sfx}@example.invalid`;
  const userIds: string[] = [];
  let venueId = "";

  // Svaki poziv koristi svježeg anon klijenta (bez dijeljene sesije).
  const signInFor = () => {
    const c = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
    return (cred: { email: string; password: string }) => c.auth.signInWithPassword(cred);
  };

  beforeAll(async () => {
    const o = await retryNet(() => registerOwner(admin, { username: ownerName, email: ownerEmail, password: pw, venueName: `test-f15 ${sfx}` }));
    if (!o.ok) throw new Error("setup owner");
    userIds.push(o.data.userId);
    venueId = o.data.venueId;
    const su = await retryNet(() => admin.auth.admin.createUser({ email: `${staffName}@staff.qr-order-easy.invalid`, password: pw, email_confirm: true }));
    if (su.error) throw su.error;
    userIds.push(su.data.user!.id);
    const sp = await admin.from("profiles").insert({ id: su.data.user!.id, role: "staff", username: staffName, venue_id: venueId });
    if (sp.error) throw new Error("setup staff");
    const au = await retryNet(() => admin.auth.admin.createUser({ email: adminEmail, password: pw, email_confirm: true }));
    if (au.error) throw au.error;
    userIds.push(au.data.user!.id);
    const ap = await admin.from("profiles").insert({ id: au.data.user!.id, role: "superadmin", username: adminName });
    if (ap.error) throw new Error("setup superadmin");
  });

  afterAll(async () => {
    await loudCleanup(async (step) => {
      await step(admin.from("venues").delete().eq("id", venueId));
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
    });
  });

  it("test_AS_030_staff_logs_in_with_username_and_password", async () => {
    const r = await login(admin, signInFor(), { identifier: staffName, password: pw });
    expect(r).toEqual({ ok: true, data: { next: "/panel" } });
  });
  it("test_AS_030_owner_logs_in_with_username_case_insensitive", async () => {
    expect((await login(admin, signInFor(), { identifier: ownerName.toUpperCase(), password: pw })).ok).toBe(true);
  });
  it("test_AS_031_owner_and_superadmin_log_in_with_email", async () => {
    expect((await login(admin, signInFor(), { identifier: ownerEmail, password: pw })).ok).toBe(true);
    expect((await login(admin, signInFor(), { identifier: adminEmail.toUpperCase(), password: pw })).ok).toBe(true);
  });
  it("test_AS_032_unknown_user_and_wrong_password_return_identical_result", async () => {
    const results = [
      await login(admin, signInFor(), { identifier: `test.nema.${sfx}`, password: pw }),
      await login(admin, signInFor(), { identifier: staffName, password: "pogresna-lozinka" }),
      await login(admin, signInFor(), { identifier: ownerEmail, password: "pogresna-lozinka" }),
      await login(admin, signInFor(), { identifier: `nema-${sfx}@example.invalid`, password: pw }),
    ];
    for (const r of results) expect(r).toEqual({ ok: false, error: "invalidCredentials" });
  });
  it("test_AS_030_login_changes_no_data_other_venue_untouched", async () => {
    const before = await admin.from("venues").select("id", { count: "exact", head: true });
    const p1 = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("venue_id", venueId);
    await login(admin, signInFor(), { identifier: staffName, password: pw });
    await login(admin, signInFor(), { identifier: staffName, password: "x" });
    const after = await admin.from("venues").select("id", { count: "exact", head: true });
    const p2 = await admin.from("profiles").select("id", { count: "exact", head: true }).eq("venue_id", venueId);
    expect(p2.count).toBe(p1.count);
    expect(Math.abs((after.count ?? 0) - (before.count ?? 0))).toBeLessThanOrEqual(5); // paralelni testovi mogu praviti lokale
  });
});
