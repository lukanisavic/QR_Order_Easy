// @vitest-environment node
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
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

describe.skipIf(!have)("AS-182 sto sa aktivnom porudžbinom se ne briše; istorija preživi (baza)", () => {
  const admin = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const suffix = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of venueIds) await step(admin.from("orders").delete().eq("venue_id", id));
      for (const id of venueIds) await step(admin.from("tables").delete().eq("venue_id", id));
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      for (const id of venueIds) await step(admin.from("venues").delete().eq("id", id));
    });
  });

  let seq = 0;
  async function setup() {
    const tag = `${suffix}${seq++}`;
    const v = await retryNet(() => admin.from("venues").insert({ name: `F100 test ${suffix}`, status: "trial", trial_ends_at: new Date(Date.now() + 86_400_000 * 20).toISOString() }).select().single());
    const venue = v.data!.id as string;
    venueIds.push(venue);
    const email = `test-f100-${tag}-${suffix}@example.invalid`;
    const password = randomPassword();
    const u = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (u.error) throw u.error;
    userIds.push(u.data.user!.id);
    await admin.from("profiles").insert({ id: u.data.user!.id, role: "owner", username: `f100.${tag}`, venue_id: venue, display_name: "own" });
    const owner = createClient(url!, anonKey!, opts);
    expect((await owner.auth.signInWithPassword({ email, password })).error).toBeNull();
    return { venue, owner };
  }
  const mkTable = async (venue: string, number: number, name: string) =>
    (await retryNet(() => admin.from("tables").insert({ venue_id: venue, number, name }).select().single())).data!;

  it("test_AS_182_owner_cannot_delete_table_with_pending_accepted_preparing_or_ready_order", async () => {
    const { venue, owner } = await setup();
    for (const [i, st] of (["pending", "accepted", "preparing", "ready"] as const).entries()) {
      const t = await mkTable(venue, i + 1, `Sto ${i + 1}`);
      const o = await admin.from("orders").insert({ venue_id: venue, table_id: t.id, device_token: "device-f100-1", status: st }).select().single();
      expect(o.error).toBeNull();
      const del = await owner.from("tables").delete().eq("id", t.id).select();
      expect(del.error?.message).toMatch(/aktivne/);
      const still = await admin.from("tables").select("id").eq("id", t.id);
      expect(still.data).toHaveLength(1);
      const ord = await admin.from("orders").select("table_id").eq("id", o.data!.id).single();
      expect(ord.data!.table_id).toBe(t.id);
    }
  });

  it("test_AS_182_served_and_rejected_orders_do_not_block_and_survive_with_table_name_snapshot", async () => {
    const { venue, owner } = await setup();
    const t = await mkTable(venue, 9, "Terasa 9");
    const served = (await admin.from("orders").insert({ venue_id: venue, table_id: t.id, device_token: "device-f100-2", status: "served" }).select().single()).data!;
    const rejected = (await admin.from("orders").insert({ venue_id: venue, table_id: t.id, device_token: "device-f100-2", status: "rejected" }).select().single()).data!;
    expect(served.table_name).toBe("Terasa 9");
    await admin.from("tables").update({ name: "Bašta" }).eq("id", t.id);
    const del = await owner.from("tables").delete().eq("id", t.id).select();
    expect(del.error).toBeNull();
    expect(del.data).toHaveLength(1);
    const left = await admin.from("orders").select("id, table_id, table_name, status").eq("venue_id", venue).order("created_at");
    expect(left.data).toHaveLength(2);
    expect(left.data!.map((r) => r.id).sort()).toEqual([served.id, rejected.id].sort());
    for (const r of left.data!) {
      expect(r.table_id).toBeNull();
      expect(r.table_name).toBe("Bašta");
    }
  });

  it("test_AS_182_owner_still_cannot_reassign_order_to_another_table", async () => {
    const { venue, owner } = await setup();
    const t1 = await mkTable(venue, 1, "A");
    const t2 = await mkTable(venue, 2, "B");
    const o = (await admin.from("orders").insert({ venue_id: venue, table_id: t1.id, device_token: "device-f100-3" }).select().single()).data!;
    const upd = await owner.from("orders").update({ table_id: t2.id }).eq("id", o.id).select();
    expect(upd.error).not.toBeNull();
    const chk = await admin.from("orders").select("table_id").eq("id", o.id).single();
    expect(chk.data!.table_id).toBe(t1.id);
  });
});
