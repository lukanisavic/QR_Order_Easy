// @vitest-environment node
// F139: M4 hardening u pravoj bazi (orders_guard, token pri insert-u, superadmin ne mijenja token, unique pozicija kategorija).
// Test redovi: e-mail test-f139-*@example.invalid, lokal "test-f139 …"; sve se čisti u afterAll.
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";
import { retryNet } from "../helpers/retry";
import { generateTableToken, TABLE_TOKEN_RE } from "@/lib/qr/token";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

nextEnv.loadEnvConfig(process.cwd());

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
const mk = (key: string | undefined) => createClient(url ?? "http://localhost:54321", key ?? "missing", liveOpts);

describe.skipIf(!have)("F139 M4 hardening (živa baza)", () => {
  const admin = mk(secret);
  const sfx = uniqueSuffix();
  const userIds: string[] = [];
  let venueId = "";
  let owner: SupabaseClient;
  let superadmin: SupabaseClient;

  async function signedIn(role: "owner" | "superadmin"): Promise<SupabaseClient> {
    const email = `test-f139-${role}-${sfx}@example.invalid`;
    const password = randomPassword();
    const u = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    expect(u.error).toBeNull();
    userIds.push(u.data.user!.id);
    const p = await retryNet(() =>
      admin.from("profiles").insert({ id: u.data.user!.id, role, username: `f139.${role}.${sfx}`, venue_id: role === "owner" ? venueId : null, display_name: `F139 ${role}` }),
    );
    expect(p.error).toBeNull();
    const c = mk(anonKey);
    expect((await retryNet(() => c.auth.signInWithPassword({ email, password }))).error).toBeNull();
    return c;
  }

  beforeAll(async () => {
    const v = await retryNet(() => admin.from("venues").insert({ name: `test-f139 ${sfx}`, status: "active" }).select().single());
    expect(v.error).toBeNull();
    venueId = v.data!.id;
    owner = await signedIn("owner");
    superadmin = await signedIn("superadmin");
  }, 60_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      if (venueId) {
        await step(admin.from("orders").delete().eq("venue_id", venueId));
        await step(admin.from("tables").delete().eq("venue_id", venueId));
        await step(admin.from("categories").delete().eq("venue_id", venueId));
      }
      for (const id of userIds) {
        await step(admin.from("profiles").delete().eq("id", id));
        await step(admin.auth.admin.deleteUser(id));
      }
      if (venueId) await step(admin.from("venues").delete().eq("id", venueId));
    });
  });

  const mkTable = async (number: number, name: string) =>
    (await retryNet(() => admin.from("tables").insert({ venue_id: venueId, number, name }).select().single())).data!;

  it("test_AS_182_employee_or_owner_cannot_blank_order_table_id_by_direct_update", async () => {
    const t = await mkTable(1, "A");
    const o = (await admin.from("orders").insert({ venue_id: venueId, table_id: t.id, device_token: "device-f139-1" }).select().single()).data!;
    const upd = await owner.from("orders").update({ table_id: null }).eq("id", o.id).select();
    expect(upd.error?.code).toBe("42501");
    const chk = await admin.from("orders").select("table_id").eq("id", o.id).single();
    expect(chk.data!.table_id).toBe(t.id);
  });

  it("test_AS_182_owner_cannot_rewrite_order_table_name_snapshot_but_can_still_change_status", async () => {
    const t = await mkTable(2, "Terasa");
    const o = (await admin.from("orders").insert({ venue_id: venueId, table_id: t.id, device_token: "device-f139-2" }).select().single()).data!;
    const bad = await owner.from("orders").update({ table_name: "Lažno ime" }).eq("id", o.id).select();
    expect(bad.error?.code).toBe("42501");
    const ok = await owner.from("orders").update({ status: "accepted" }).eq("id", o.id).select().single();
    expect(ok.error).toBeNull();
    const row = await admin.from("orders").select("table_name, status").eq("id", o.id).single();
    expect(row.data).toEqual({ table_name: "Terasa", status: "accepted" });
  });

  it("test_AS_182_table_delete_trigger_error_has_its_own_sqlstate_for_race_mapping", async () => {
    const t = await mkTable(3, "Race");
    await admin.from("orders").insert({ venue_id: venueId, table_id: t.id, device_token: "device-f139-3", status: "pending" });
    const del = await owner.from("tables").delete().eq("id", t.id).select();
    expect(del.error?.code).toBe("QR182");
  });

  it("test_AS_086_superadmin_cannot_change_table_token", async () => {
    const token = generateTableToken();
    const t = (await retryNet(() => admin.from("tables").insert({ venue_id: venueId, number: 4, name: "Sa", token }).select().single())).data!;
    const bad = await superadmin.from("tables").update({ token: generateTableToken() }).eq("id", t.id).select();
    expect(bad.error?.code).toBe("42501");
    expect((await admin.from("tables").select("token").eq("id", t.id).single()).data!.token).toBe(token);
  });

  it("test_AS_085_owner_direct_insert_cannot_pick_a_weak_token_db_forces_base62_default", async () => {
    const weak = "aaaaaaaaaaaaaaaaaaaaaa";
    const ins = await owner.from("tables").insert({ venue_id: venueId, number: 5, name: "Slab", token: weak }).select().single();
    expect(ins.error).toBeNull();
    expect(ins.data!.token).not.toBe(weak);
    expect(ins.data!.token).toMatch(TABLE_TOKEN_RE);
  });

  it("test_AS_085_service_role_may_still_choose_its_own_token", async () => {
    const own = generateTableToken();
    const ins = await admin.from("tables").insert({ venue_id: venueId, number: 6, name: "Svc", token: own }).select().single();
    expect(ins.error).toBeNull();
    expect(ins.data!.token).toBe(own);
  });

  it("test_AS_066_categories_position_is_unique_per_venue_and_default_appends", async () => {
    const dup = await admin.from("categories").insert([
      { venue_id: venueId, name: "P1", position: 7 },
      { venue_id: venueId, name: "P2", position: 7 },
    ]);
    expect(dup.error?.code).toBe("23505");
    const a = await admin.from("categories").insert({ venue_id: venueId, name: "D1" }).select("position").single();
    const b = await admin.from("categories").insert({ venue_id: venueId, name: "D2" }).select("position").single();
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    expect(b.data!.position).toBe(a.data!.position + 1);
  });
});
