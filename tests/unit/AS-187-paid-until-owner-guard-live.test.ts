// @vitest-environment node
// F104: samo superadmin smije upisati "plaćeno do"; vlasnik lokala ne smije (živa baza, okidač venues_guard).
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
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;

describe.skipIf(!have)("F104 vlasnik ne može mijenjati paid_until (živa baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const suffix = uniqueSuffix();
  let venueId = "";
  let userId = "";
  let owner: Client;

  beforeAll(async () => {
    const v = await retryNet(async () => {
      const r = await admin.from("venues").insert({ name: `test-f104 ${suffix}`, status: "active", paid_until: "2099-01-01" }).select().single();
      if (r.error || !r.data) throw r.error;
      return r.data;
    });
    venueId = v.id;
    const email = `test-f104-${suffix}@example.invalid`;
    const password = randomPassword();
    const u = await retryNet(async () => {
      const r = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (r.error || !r.data.user) throw r.error;
      return r.data.user;
    });
    userId = u.id;
    const ins = await admin.from("profiles").insert({ id: userId, role: "owner", username: `f104.${suffix}`, venue_id: venueId, display_name: "Vlasnik" });
    expect(ins.error).toBeNull();
    owner = createClient(url ?? "", anonKey ?? "", liveOpts) as Client;
    expect((await owner.auth.signInWithPassword({ email, password })).error).toBeNull();
  }, 60_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      if (venueId) await step(admin.from("profiles").delete().eq("id", userId));
      if (userId) await step(admin.auth.admin.deleteUser(userId));
      if (venueId) await step(admin.from("venues").delete().eq("id", venueId));
    });
  }, 60_000);

  it("test_AS_187_failure_owner_cannot_change_paid_until", async () => {
    const r = await owner.from("venues").update({ paid_until: "2030-01-01" }).eq("id", venueId).select();
    expect(r.error).not.toBeNull();
    const back = await admin.from("venues").select("paid_until").eq("id", venueId).single();
    expect(back.data?.paid_until).toBe("2099-01-01");
  }, 30_000);

  it("test_AS_187_failure_owner_cannot_clear_paid_until_or_change_status", async () => {
    expect((await owner.from("venues").update({ paid_until: null }).eq("id", venueId).select()).error).not.toBeNull();
    expect((await owner.from("venues").update({ status: "trial" }).eq("id", venueId).select()).error).not.toBeNull();
    const back = await admin.from("venues").select("paid_until,status").eq("id", venueId).single();
    expect(back.data).toEqual({ paid_until: "2099-01-01", status: "active" });
  }, 30_000);
});
