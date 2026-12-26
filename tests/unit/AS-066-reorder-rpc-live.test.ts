// @vitest-environment node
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
const opts = liveOpts;
const mk = (key: string | undefined) => createClient(url ?? "http://localhost:54321", key ?? "missing", opts);

type Side = { venueId: string; userId: string; client: SupabaseClient; ids: string[] };

describe.skipIf(!have)("AS-066 reorder_categories RPC (živa baza, pravi vlasnik sa JWT-om)", () => {
  const admin = mk(secret);
  const suffix = uniqueSuffix();
  const a: Side = { venueId: "", userId: "", client: mk(anonKey), ids: [] };
  const b: Side = { venueId: "", userId: "", client: mk(anonKey), ids: [] };

  async function seed(side: Side, tag: string) {
    const v = await retryNet(() => admin.from("venues").insert({ name: `test-f143 ${tag} ${suffix}`, status: "active" }).select().single());
    expect(v.error).toBeNull();
    side.venueId = v.data!.id;
    const email = `test-f143-${tag}-${suffix}@example.invalid`;
    const password = randomPassword();
    const u = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    expect(u.error).toBeNull();
    side.userId = u.data.user!.id;
    const p = await retryNet(() =>
      admin.from("profiles").insert({ id: side.userId, role: "owner", username: `f143.${tag}.${suffix}`, venue_id: side.venueId, display_name: `F143 ${tag}` }),
    );
    expect(p.error).toBeNull();
    const si = await retryNet(() => side.client.auth.signInWithPassword({ email, password }));
    expect(si.error).toBeNull();
    const rows = [1, 2, 3].map((n) => ({ venue_id: side.venueId, name: `${tag}${n}`, position: n }));
    const c = await retryNet(() => admin.from("categories").insert(rows).select("id, position").order("position"));
    expect(c.error).toBeNull();
    side.ids = c.data!.map((r) => r.id as string);
  }

  async function order(side: Side): Promise<string[]> {
    const r = await admin.from("categories").select("id").eq("venue_id", side.venueId).order("position");
    expect(r.error).toBeNull();
    return r.data!.map((x) => x.id as string);
  }

  beforeAll(async () => {
    await seed(a, "a");
    await seed(b, "b");
  });

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const s of [a, b]) {
        if (s.venueId) await step(admin.from("venues").delete().eq("id", s.venueId));
        if (s.userId) {
          await step(admin.from("profiles").delete().eq("id", s.userId));
          await step(admin.auth.admin.deleteUser(s.userId));
        }
      }
    });
  });

  it("test_AS_066_rpc_rejects_partial_list_and_order_unchanged", async () => {
    const before = await order(a);
    const r = await a.client.rpc("reorder_categories", { p_venue_id: a.venueId, p_ids: [a.ids[2], a.ids[0]] });
    expect(r.error).not.toBeNull();
    expect(await order(a)).toEqual(before);
  });

  it("test_AS_066_rpc_rejects_duplicate_ids_and_order_unchanged", async () => {
    const before = await order(a);
    const r = await a.client.rpc("reorder_categories", { p_venue_id: a.venueId, p_ids: [a.ids[0], a.ids[0], a.ids[1]] });
    expect(r.error).not.toBeNull();
    expect(await order(a)).toEqual(before);
  });

  it("test_AS_066_rpc_rejects_foreign_venue_category_id_and_order_unchanged", async () => {
    const beforeA = await order(a);
    const beforeB = await order(b);
    const r = await a.client.rpc("reorder_categories", { p_venue_id: a.venueId, p_ids: [a.ids[1], a.ids[0], b.ids[0]] });
    expect(r.error).not.toBeNull();
    expect(await order(a)).toEqual(beforeA);
    expect(await order(b)).toEqual(beforeB);
  });

  it("test_AS_066_rpc_rejects_other_owners_venue_id_and_order_unchanged", async () => {
    const beforeB = await order(b);
    const r = await a.client.rpc("reorder_categories", { p_venue_id: b.venueId, p_ids: [...b.ids].reverse() });
    expect(r.error).not.toBeNull();
    expect(await order(b)).toEqual(beforeB);
  });

  it("test_AS_066_rpc_accepts_full_valid_list_and_persists_order", async () => {
    const next = [a.ids[2], a.ids[0], a.ids[1]];
    const r = await a.client.rpc("reorder_categories", { p_venue_id: a.venueId, p_ids: next });
    expect(r.error).toBeNull();
    expect(r.data).toBe(3);
    expect(await order(a)).toEqual(next);
  });

  it("test_AS_066_rpc_anon_cannot_call", async () => {
    const r = await mk(anonKey).rpc("reorder_categories", { p_venue_id: b.venueId, p_ids: [...b.ids].reverse() });
    expect(r.error).not.toBeNull();
  });
});
