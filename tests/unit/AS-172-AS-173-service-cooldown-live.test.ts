// @vitest-environment node
// F093: živi test ograničenja ponavljanja create_service_request (60 s) — AS-172, AS-173.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { loudCleanup } from "../helpers/loud-cleanup";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
if (process.env.CI && !have) throw new Error("CI zahtijeva Supabase tajne za žive testove");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, "public", any>;
const opts = liveOpts;
const DEV = "dev-f093-aaaaaaaa";
const DEV2 = "dev-f093-bbbbbbbb";

describe.skipIf(!have)("F093 create_service_request cooldown (živa baza)", () => {
  let admin: Client;
  let anon: Client;
  let vid = "", tableId = "", tok = "", tok2 = "";
  const sfx = uniqueSuffix();
  const call = (token: string, kind: string, dev = DEV) =>
    anon.rpc("create_service_request", { p_table_token: token, p_device_token: dev, p_kind: kind });
  const count = async (kind: string, table = tableId, dev = DEV) =>
    (await admin.from("service_requests").select("id").eq("table_id", table).eq("device_token", dev).eq("kind", kind)).data?.length ?? 0;
  /** Postarivanje svih zahtjeva za `seconds` sekundi, računato iz created_at samog reda (sat baze), ne iz lokalnog sata. */
  const age = async (seconds: number) => {
    const { data } = await admin.from("service_requests").select("id, created_at").eq("venue_id", vid);
    for (const r of data ?? []) {
      const t = new Date(new Date(r.created_at).getTime() - seconds * 1000).toISOString();
      await admin.from("service_requests").update({ created_at: t }).eq("id", r.id);
    }
  };

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    anon = createClient(url!, anonKey!, opts);
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    vid = (await admin.from("venues").insert({ name: `test-f093 ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id, token").single().throwOnError()).data!;
    tableId = t.id; tok = t.token;
    tok2 = (await admin.from("tables").insert({ venue_id: vid, number: 2, name: "Sto 2" }).select("token").single().throwOnError()).data!.token;
  });
  afterAll(async () => {
    if (!vid) return;
    await loudCleanup(async (step) => {
      await step(admin.from("service_requests").delete().eq("venue_id", vid));
      await step(admin.from("tables").delete().eq("venue_id", vid));
      await step(admin.from("venues").delete().eq("id", vid));
    });
  });

  it("test_AS_172_waiter_repeat_within_a_minute_is_rejected_then_allowed_after_a_minute", async () => {
    expect((await call(tok, "waiter")).data).toMatchObject({ ok: true });
    const again = await call(tok, "waiter");
    expect(again.error).toBeNull();
    expect(again.data).toMatchObject({ ok: false, error: "cooldown" });
    const ra = (again.data as { retry_after: number }).retry_after;
    expect(ra).toBeGreaterThan(0);
    expect(ra).toBeLessThanOrEqual(60);
    expect(await count("waiter")).toBe(1);
    await age(61);
    expect((await call(tok, "waiter")).data).toMatchObject({ ok: true });
    expect(await count("waiter")).toBe(2);
  });

  it("test_AS_172_boundary_59_seconds_old_still_blocked", async () => {
    // Red je 59 s star u trenutku poziva; ako mreža/opterećenje potroše >0,8 s između starenja i poziva
    // (monotoni sat, ne zidni, mjeren od stvaranja reda), granica se ne može pošteno provjeriti pa ponavljamo.
    let verified = false;
    for (let attempt = 0; attempt < 5 && !verified; attempt++) {
      await admin.from("service_requests").delete().eq("venue_id", vid);
      const t0 = performance.now(); // od stvaranja reda do poziva
      expect((await call(tok, "waiter")).data).toMatchObject({ ok: true });
      await age(59);
      const r = await call(tok, "waiter");
      if (performance.now() - t0 > 800) continue;
      expect(r.data).toMatchObject({ ok: false, error: "cooldown" });
      expect((r.data as { retry_after: number }).retry_after).toBeLessThanOrEqual(2);
      expect(await count("waiter")).toBe(1);
      verified = true;
    }
    expect(verified).toBe(true);
  });

  it("test_AS_173_payment_request_repeat_blocked_within_a_minute_allowed_after", async () => {
    await admin.from("service_requests").delete().eq("venue_id", vid);
    expect((await call(tok, "pay_card")).data).toMatchObject({ ok: true });
    expect((await call(tok, "pay_card")).data).toMatchObject({ ok: false, error: "cooldown" });
    // F146: keš odmah poslije kartice dijeli isti limit
    const cash = await call(tok, "pay_cash");
    expect(cash.data).toMatchObject({ ok: false, error: "cooldown" });
    expect((cash.data as { retry_after: number }).retry_after).toBeGreaterThan(0);
    expect(await count("pay_card")).toBe(1);
    expect(await count("pay_cash")).toBe(0);
    // konobar je nezavisan od plaćanja
    expect((await call(tok, "waiter")).data).toMatchObject({ ok: true });
    await age(61);
    expect((await call(tok, "pay_cash")).data).toMatchObject({ ok: true });
    expect((await call(tok, "pay_card")).data).toMatchObject({ ok: false, error: "cooldown" });
    await age(61);
    expect((await call(tok, "pay_card")).data).toMatchObject({ ok: true });
    expect(await count("pay_card")).toBe(2);
    expect(await count("pay_cash")).toBe(1);
  });

  it("test_AS_173_payment_cooldown_is_per_device_and_table", async () => {
    await admin.from("service_requests").delete().eq("venue_id", vid);
    expect((await call(tok, "pay_card")).data).toMatchObject({ ok: true });
    expect((await call(tok, "pay_cash", DEV2)).data).toMatchObject({ ok: true });
    expect((await call(tok2, "pay_cash")).data).toMatchObject({ ok: true });
  });

  it("test_AS_172_cooldown_is_per_kind_device_and_table", async () => {
    await admin.from("service_requests").delete().eq("venue_id", vid);
    expect((await call(tok, "waiter")).data).toMatchObject({ ok: true });
    // druga vrsta (plaćanje), drugi uređaj i drugi sto nisu blokirani
    expect((await call(tok, "pay_card")).data).toMatchObject({ ok: true });
    expect((await call(tok, "waiter", DEV2)).data).toMatchObject({ ok: true });
    expect((await call(tok2, "waiter")).data).toMatchObject({ ok: true });
  });

  it("test_AS_172_failure_concurrent_duplicates_store_only_one", async () => {
    await admin.from("service_requests").delete().eq("venue_id", vid);
    const rs = await Promise.all([1, 2, 3, 4].map(() => call(tok, "waiter")));
    expect(rs.filter((r) => (r.data as { ok: boolean }).ok).length).toBe(1);
    expect(await count("waiter")).toBe(1);
  });

  it("test_AS_172_side_effect_validation_errors_still_win_over_cooldown", async () => {
    expect((await call(tok, "free_beer")).data).toEqual({ ok: false, error: "invalid_kind" });
    expect((await call(tok, "waiter", "kratko")).data).toEqual({ ok: false, error: "invalid_device" });
    expect((await call("x".repeat(40), "waiter")).data).toEqual({ ok: false, error: "table_not_found" });
  });
});
