// @vitest-environment node
// F167 (M6 FU-4 f): dva RAZLIČITA zaposlena (dvije prave sesije) istovremeno pomjeraju istu porudžbinu: tačno jedan uspije.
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

describe.skipIf(!have)("F167 istovremeno pomjeranje iste porudžbine (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", liveOpts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", tbl = "";
  let s1: { client: Client; id: string; name: string }, s2: { client: Client; id: string; name: string };

  async function mkUser(venue_id: string, tag: string, display_name: string) {
    const email = `test-f167p-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin.from("profiles").insert({ id: data.user.id, role: "staff", username: `f167p${tag}.${sfx}`, venue_id, display_name });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, liveOpts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return { client: c, id: data.user.id as string, name: display_name };
  }
  const mkOrder = async () => (await admin.from("orders").insert({ venue_id: A, table_id: tbl, device_token: "dev-f167p-aaaaaaaa" }).select("id").single()).data!.id as string;
  const move = (c: Client, id: string, to: string) => c.rpc("set_order_status", { p_order_id: id, p_new_status: to });

  beforeAll(async () => {
    const v = await retryNet(async () => admin.from("venues").insert({ name: `test-f167p ${sfx}`, status: "active" }).select("id").single());
    if (v.error || !v.data) throw v.error;
    A = v.data.id;
    venueIds.push(A);
    s1 = await mkUser(A, "a", "Prva Konobarica");
    s2 = await mkUser(A, "b", "Drugi Konobar");
    tbl = (await admin.from("tables").insert({ venue_id: A, number: 1, name: "Sto A" }).select("id").single().throwOnError()).data!.id;
  }, 90_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) {
        await step(admin.from("orders").delete().eq("venue_id", v));
        await step(admin.from("tables").delete().eq("venue_id", v));
        await step(admin.from("profiles").delete().eq("venue_id", v));
      }
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_129_two_different_staff_accepting_the_same_order_at_once_gives_exactly_one_ok_and_records_the_winner", async () => {
    for (let round = 0; round < 6; round++) {
      const id = await mkOrder();
      const [r1, r2] = await Promise.all([move(s1.client, id, "accepted"), move(s2.client, id, "accepted")]);
      const oks = [r1.data, r2.data].filter((d) => d?.ok === true);
      const losers = [r1.data, r2.data].filter((d) => d?.ok !== true);
      expect(oks).toHaveLength(1);
      expect(losers).toHaveLength(1);
      expect(losers[0]).toMatchObject({ ok: false, error: "invalid_transition" });
      const winner = r1.data?.ok === true ? s1 : s2;
      const row = (await admin.from("orders").select("status,accepted_by,accepted_by_name").eq("id", id).single()).data!;
      expect(row).toMatchObject({ status: "accepted", accepted_by: winner.id, accepted_by_name: winner.name });
    }
  }, 90_000);

  it("test_AS_131_two_different_staff_advancing_the_same_order_at_once_gives_exactly_one_ok_per_step", async () => {
    const id = await mkOrder();
    expect((await move(s1.client, id, "accepted")).data).toMatchObject({ ok: true });
    for (const step of ["preparing", "ready", "served"]) {
      const [r1, r2] = await Promise.all([move(s1.client, id, step), move(s2.client, id, step)]);
      expect([r1.data, r2.data].filter((d) => d?.ok === true)).toHaveLength(1);
      expect([r1.data, r2.data].filter((d) => d?.ok !== true)[0]).toMatchObject({ ok: false, error: "invalid_transition" });
      expect((await admin.from("orders").select("status").eq("id", id).single()).data!.status).toBe(step);
    }
    const row = (await admin.from("orders").select("served_by,served_by_name").eq("id", id).single()).data!;
    expect([s1.id, s2.id]).toContain(row.served_by);
    expect(row.served_by_name).toBe(row.served_by === s1.id ? s1.name : s2.name);
  }, 90_000);
});
