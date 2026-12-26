// @vitest-environment node
// F049: živi test create_service_request (anon) — upis zahtjeva samo kroz RPC; drugi lokal nije pogođen.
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
const DEV = "dev-f049-aaaaaaaa";

describe.skipIf(!have)("F049 create_service_request (živa baza, anon)", () => {
  let admin: Client;
  let anon: Client;
  let vid = "", otherVid = "", disabledVid = "", tableId = "", tok = "", tokInactive = "", tokOther = "", tokDisabled = "";
  const sfx = uniqueSuffix();
  const call = (token: string, kind: string, dev = DEV) =>
    anon.rpc("create_service_request", { p_table_token: token, p_device_token: dev, p_kind: kind });
  const rows = async (v: string) => (await admin.from("service_requests").select("kind, table_id, device_token").eq("venue_id", v)).data ?? [];

  beforeAll(async () => {
    admin = createClient(url!, secret!, opts);
    anon = createClient(url!, anonKey!, opts);
    const trial = new Date(Date.now() + 86_400_000 * 20).toISOString();
    vid = (await admin.from("venues").insert({ name: `test-f049 ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    otherVid = (await admin.from("venues").insert({ name: `test-f049b ${sfx}`, status: "trial", trial_ends_at: trial }).select("id").single().throwOnError()).data!.id;
    disabledVid = (await admin.from("venues").insert({ name: `test-f049c ${sfx}`, status: "disabled" }).select("id").single().throwOnError()).data!.id;
    const t = (await admin.from("tables").insert({ venue_id: vid, number: 1, name: "Sto 1" }).select("id, token").single().throwOnError()).data!;
    tableId = t.id; tok = t.token;
    tokInactive = (await admin.from("tables").insert({ venue_id: vid, number: 2, name: "Sto 2", is_active: false }).select("token").single().throwOnError()).data!.token;
    tokOther = (await admin.from("tables").insert({ venue_id: otherVid, number: 1, name: "Sto D" }).select("token").single().throwOnError()).data!.token;
    tokDisabled = (await admin.from("tables").insert({ venue_id: disabledVid, number: 1, name: "Sto X" }).select("token").single().throwOnError()).data!.token;
  });
  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of [vid, otherVid, disabledVid]) {
        if (!v) continue;
        await step(admin.from("service_requests").delete().eq("venue_id", v));
        await step(admin.from("tables").delete().eq("venue_id", v));
        await step(admin.from("venues").delete().eq("id", v));
      }
    });
  });

  it("test_AS_114_waiter_request_is_stored_for_the_table", async () => {
    const r = await call(tok, "waiter");
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ ok: true });
    expect(await rows(vid)).toEqual([{ kind: "waiter", table_id: tableId, device_token: DEV }]);
  });

  it("test_AS_115_pay_card_and_pay_cash_are_stored", async () => {
    await admin.from("service_requests").delete().eq("venue_id", vid); // nezavisan od prethodnog testa
    expect((await call(tok, "pay_card")).data).toMatchObject({ ok: true });
    // F146: kartica i keš dijele limit od 60 s — starimo zahtjev prije drugog, iz created_at samog reda (sat baze)
    const { data: made } = await admin.from("service_requests").select("id, created_at").eq("venue_id", vid);
    for (const r of made ?? []) {
      const t = new Date(new Date(r.created_at).getTime() - 61_000).toISOString();
      await admin.from("service_requests").update({ created_at: t }).eq("id", r.id);
    }
    expect((await call(tok, "pay_cash")).data).toMatchObject({ ok: true });
    const kinds = (await rows(vid)).map((r) => r.kind).sort();
    expect(kinds).toEqual(["pay_card", "pay_cash"]);
  });

  it("test_AS_114_invalid_inputs_are_rejected_and_nothing_stored", async () => {
    const before = (await rows(vid)).length;
    expect((await call(tok, "free_beer")).data).toEqual({ ok: false, error: "invalid_kind" });
    expect((await call(tok, "waiter", "kratko")).data).toEqual({ ok: false, error: "invalid_device" });
    expect((await call("x".repeat(40), "waiter")).data).toEqual({ ok: false, error: "table_not_found" });
    expect((await call(tokInactive, "waiter")).data).toEqual({ ok: false, error: "table_inactive" });
    expect((await call(tokDisabled, "waiter")).data).toEqual({ ok: false, error: "venue_disabled" });
    expect((await rows(vid)).length).toBe(before);
    expect((await rows(disabledVid)).length).toBe(0);
  });

  it("test_AS_114_side_effect_other_venue_untouched_and_anon_has_no_direct_access", async () => {
    expect((await rows(otherVid)).length).toBe(0);
    const vidBefore = (await rows(vid)).length;
    const ins = await anon.from("service_requests").insert({ venue_id: vid, table_id: tableId, device_token: DEV, kind: "waiter" });
    expect(ins.error).not.toBeNull();
    const sel = await anon.from("service_requests").select("id");
    expect(sel.data ?? []).toEqual([]);
    // zahtjev za sto jednog lokala ne pojavljuje se u drugom
    await call(tokOther, "waiter");
    expect((await rows(otherVid)).length).toBe(1);
    expect((await rows(vid)).length).toBe(vidBefore);
  });
});
