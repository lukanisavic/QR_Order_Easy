// @vitest-environment node
// F170 (M7 scrutiny FU-2): istekla proba (trial_ends_at u prošlosti) NE gasi lokal — AS-160.
// Gost (anon RPC) i osoblje (RLS) rade; svaka provjera datuma ili automatsko gašenje mora oboriti ove testove.
import { readdirSync, readFileSync } from "node:fs";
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
const DEV = "dev-f170-aaaaaaaa";

describe.skipIf(!have)("F170 istekla proba ne gasi lokal (živa baza)", () => {
  let admin: Client;
  let anon: Client;
  let staff: Client;
  let vid = "", tok = "", tableId = "", espresso = "", orderId = "", userId = "";
  const sfx = uniqueSuffix();

  beforeAll(async () => {
    admin = createClient(url!, secret!, liveOpts) as Client;
    anon = createClient(url!, anonKey!, liveOpts) as Client;
    const past = new Date(Date.now() - 86_400_000 * 5).toISOString();
    const v = await admin.from("venues").insert({ name: `test-f170 ${sfx}`, status: "trial", trial_ends_at: past }).select("id").single();
    if (v.error) throw v.error;
    vid = v.data.id;
    const cat = (await admin.from("categories").insert({ venue_id: vid, name: "Pića" }).select("id").single().throwOnError()).data!.id;
    espresso = (await admin.from("products").insert({ venue_id: vid, category_id: cat, name: "Espresso", price: 1.5 }).select("id").single().throwOnError()).data!.id;
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id,token").single().throwOnError()).data!;
    tableId = t.id; tok = t.token;

    const email = `test-f170-s-${sfx}@example.invalid`;
    const password = randomPassword();
    const c = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (c.error || !c.data.user) throw c.error;
    userId = c.data.user.id;
    const p = await admin.from("profiles").insert({ id: userId, role: "staff", username: `test.f170s.${sfx}`.slice(0, 30), venue_id: vid, display_name: "f170" });
    expect(p.error).toBeNull();
    staff = createClient(url!, anonKey!, liveOpts) as Client;
    expect((await staff.auth.signInWithPassword({ email, password })).error).toBeNull();
  }, 90_000);

  afterAll(async () => {
    if (!admin) return;
    await loudCleanup(async (step) => {
      if (vid) {
        await step(admin.from("service_requests").delete().eq("venue_id", vid));
        await step(admin.from("orders").delete().eq("venue_id", vid));
        await step(admin.from("products").delete().eq("venue_id", vid));
        await step(admin.from("tables").delete().eq("venue_id", vid));
        await step(admin.from("categories").delete().eq("venue_id", vid));
      }
      if (userId) {
        await step(admin.from("profiles").delete().eq("id", userId));
        await step(admin.auth.admin.deleteUser(userId));
      }
      if (vid) await step(admin.from("venues").delete().eq("id", vid));
    });
  });

  it("test_AS_160_precondition_trial_really_expired_and_status_still_trial", async () => {
    const v = (await admin.from("venues").select("status, trial_ends_at").eq("id", vid).single()).data!;
    expect(v.status).toBe("trial");
    expect(new Date(v.trial_ends_at as string).getTime()).toBeLessThan(Date.now() - 86_400_000 * 4);
  });

  it("test_AS_160_guest_menu_is_returned_for_expired_trial", async () => {
    const r = await anon.rpc("get_guest_menu", { p_token: tok });
    expect(r.error).toBeNull();
    const cats = r.data.categories as { name: string; products?: { name: string }[] }[];
    expect(cats.map((c) => c.name)).toEqual(["Pića"]);
    expect(JSON.stringify(r.data)).toContain("Espresso");
  });

  it("test_AS_160_guest_can_submit_order_on_active_table_for_expired_trial", async () => {
    const r = await anon.rpc("submit_order", { p_table_token: tok, p_device_token: DEV, p_items: [{ product_id: espresso, quantity: 2 }], p_note: null });
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ ok: true });
    const o = (await admin.from("orders").select("id").eq("venue_id", vid).eq("table_id", tableId)).data!;
    expect(o).toHaveLength(1);
    orderId = o[0].id;
  });

  it("test_AS_160_guest_can_create_service_request_for_expired_trial", async () => {
    const r = await anon.rpc("create_service_request", { p_table_token: tok, p_device_token: DEV, p_kind: "waiter" });
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ ok: true });
    expect((await admin.from("service_requests").select("id").eq("venue_id", vid).eq("kind", "waiter")).data).toHaveLength(1);
  });

  it("test_AS_160_staff_reads_and_updates_orders_under_rls_for_expired_trial", async () => {
    const list = await staff.from("orders").select("id, status").eq("venue_id", vid);
    expect(list.error).toBeNull();
    expect((list.data ?? []).map((o) => o.id)).toContain(orderId);
    const acc = await staff.from("orders").update({ status: "accepted" }).eq("id", orderId).select("id, status");
    expect(acc.error).toBeNull();
    expect(acc.data).toHaveLength(1);
    const up = await staff.from("orders").update({ status: "preparing" }).eq("id", orderId).select("id, status");
    expect(up.error).toBeNull();
    expect(up.data).toHaveLength(1);
    expect(up.data![0].status).toBe("preparing");
    expect((await admin.from("orders").select("status").eq("id", orderId).single()).data!.status).toBe("preparing");
    const sr = await staff.from("service_requests").select("id").eq("venue_id", vid);
    expect(sr.error).toBeNull();
    expect(sr.data!.length).toBeGreaterThan(0);
  });

  it("test_AS_160_venue_status_still_trial_after_all_actions", async () => {
    expect((await admin.from("venues").select("status").eq("id", vid).single()).data!.status).toBe("trial");
  });
});

describe("F170 nijedan pg_cron posao ne dira lokale ili trial_ends_at (migracije)", () => {
  it("test_AS_160_no_cron_schedule_in_migrations_references_venues_or_trial", () => {
    const dir = "supabase/migrations";
    const offenders: string[] = [];
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql"))) {
      const sql = readFileSync(`${dir}/${f}`, "utf8");
      for (const m of sql.matchAll(/cron\.schedule\s*\([\s\S]*?\);/gi)) {
        if (/trial_ends_at|\bvenues\b|paid_until|status\s*=\s*'disabled'/i.test(m[0])) offenders.push(f);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe.skipIf(!have)("F177 pg_cron: samo poznati poslovi, nijedan ne dira lokale (živa baza)", () => {
  it("test_AS_160_live_cron_jobs_are_exactly_the_allow_list_and_none_touches_venues", async () => {
    const admin = createClient(url!, secret!, liveOpts) as Client;
    const r = await admin.rpc("cron_job_schedules");
    expect(r.error).toBeNull();
    const jobs = r.data as { jobname: string; command: string; active: boolean }[];
    // Allow-lista: svaki novi posao mora svjesno ući ovdje, uz provjeru da ne gasi lokale.
    expect(jobs.map((j) => j.jobname).sort()).toEqual(["delete-old-orders", "purge-cron-history"]);
    for (const j of jobs) expect(j.command).not.toMatch(/trial_ends_at|\bvenues\b|paid_until|disabled/i);
  }, 30_000);
});
