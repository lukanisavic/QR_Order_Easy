// @vitest-environment node
// F050: živi test pravila statusa (prave JWT sesije vlasnika/zaposlenog; baza je izvor istine).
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
const opts = liveOpts;

describe.skipIf(!have)("F050 pravila statusa porudžbine (živa baza)", () => {
  const admin: Client = createClient(url ?? "http://localhost:54321", secret ?? "missing", opts);
  const anon: Client = createClient(url ?? "http://localhost:54321", anonKey ?? "missing", opts);
  const sfx = uniqueSuffix();
  const venueIds: string[] = [];
  const userIds: string[] = [];
  let A = "", B = "", tblA = "", tblB = "";
  let ownerA: Client, staffA: Client, ownerB: Client;
  let ownerAId = "", staffAId = "";

  async function mkVenue(tag: string) {
    const { data, error } = await retryNet(async () =>
      admin.from("venues").insert({ name: `F050 ${tag} ${sfx}`, status: "active" }).select("id").single());
    if (error || !data) throw error;
    venueIds.push(data.id);
    return data.id as string;
  }
  async function mkUser(venue_id: string, role: "owner" | "staff", tag: string) {
    const email = `test-f050-${tag}-${sfx}@example.invalid`;
    const password = randomPassword();
    const { data, error } = await retryNet(() => admin.auth.admin.createUser({ email, password, email_confirm: true }));
    if (error || !data.user) throw error;
    userIds.push(data.user.id);
    const ins = await admin.from("profiles").insert({ id: data.user.id, role, username: `f050${tag}.${sfx}`, venue_id, display_name: `Ime ${tag}` });
    expect(ins.error).toBeNull();
    const c: Client = createClient(url!, anonKey!, opts);
    expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
    return { client: c, id: data.user.id as string };
  }
  async function mkOrder(venue: string, table: string, status = "pending") {
    const { data, error } = await admin
      .from("orders")
      .insert({ venue_id: venue, table_id: table, device_token: "dev-f050-aaaaaaaa", status })
      .select("id").single();
    if (error || !data) throw error;
    return data.id as string;
  }
  const row = async (id: string) => (await admin.from("orders").select("*").eq("id", id).single()).data!;
  const setStatus = (c: Client, id: string, status: string, reason?: string) =>
    c.rpc("set_order_status", { p_order_id: id, p_new_status: status, ...(reason !== undefined ? { p_reason: reason } : {}) });

  beforeAll(async () => {
    A = await mkVenue("A");
    B = await mkVenue("B");
    const oa = await mkUser(A, "owner", "oa"); ownerA = oa.client; ownerAId = oa.id;
    const sa = await mkUser(A, "staff", "sa"); staffA = sa.client; staffAId = sa.id;
    ownerB = (await mkUser(B, "owner", "ob")).client;
    tblA = (await admin.from("tables").insert({ venue_id: A, number: 1, name: "Sto A" }).select("id").single().throwOnError()).data!.id;
    tblB = (await admin.from("tables").insert({ venue_id: B, number: 1, name: "Sto B" }).select("id").single().throwOnError()).data!.id;
  }, 60_000);

  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const v of venueIds) {
        await step(admin.from("orders").delete().eq("venue_id", v));
        await step(admin.from("tables").delete().eq("venue_id", v));
      }
      for (const v of venueIds) await step(admin.from("profiles").delete().eq("venue_id", v));
      for (const u of userIds) await step(admin.auth.admin.deleteUser(u));
      for (const v of venueIds) await step(admin.from("venues").delete().eq("id", v));
    });
  }, 60_000);

  it("test_AS_131_staff_walks_pending_to_served_in_order_with_timestamps_and_user", async () => {
    const id = await mkOrder(A, tblA);
    expect((await setStatus(staffA, id, "accepted")).data).toEqual({ ok: true, status: "accepted" });
    let r = await row(id);
    expect(r.accepted_by).toBe(staffAId);
    expect(r.accepted_at).not.toBeNull();
    expect(r.accepted_by_name).toBe("Ime sa");
    expect((await setStatus(ownerA, id, "preparing")).data).toMatchObject({ ok: true });
    expect((await setStatus(staffA, id, "ready")).data).toMatchObject({ ok: true });
    expect((await setStatus(ownerA, id, "served")).data).toMatchObject({ ok: true });
    r = await row(id);
    expect(r.status).toBe("served");
    expect(r.served_by).toBe(ownerAId);
    expect([r.preparing_at, r.ready_at, r.served_at].every(Boolean)).toBe(true);
    expect(r.reject_reason).toBeNull();
  });

  it("test_AS_131_skipping_a_step_or_going_backwards_fails_and_leaves_row_unchanged", async () => {
    const id = await mkOrder(A, tblA);
    expect((await setStatus(staffA, id, "preparing")).data).toEqual({ ok: false, error: "invalid_transition" });
    expect((await setStatus(staffA, id, "served")).data).toEqual({ ok: false, error: "invalid_transition" });
    expect((await setStatus(staffA, id, "pending")).data).toEqual({ ok: false, error: "invalid_transition" });
    await setStatus(staffA, id, "accepted");
    await setStatus(staffA, id, "preparing");
    expect((await setStatus(staffA, id, "accepted")).data).toEqual({ ok: false, error: "invalid_transition" });
    expect((await setStatus(staffA, id, "rejected", "kasno")).data).toEqual({ ok: false, error: "invalid_transition" });
    expect((await row(id)).status).toBe("preparing");
  });

  it("test_AS_131_direct_table_update_cannot_bypass_the_rules", async () => {
    const id = await mkOrder(A, tblA);
    const skip = await staffA.from("orders").update({ status: "served" }).eq("id", id).select();
    expect(skip.error).not.toBeNull();
    expect((await row(id)).status).toBe("pending");
    // dozvoljen prelaz direktno: vrijeme/korisnika i dalje upisuje baza, a ne klijent
    const forged = await staffA.from("orders").update({ status: "accepted", accepted_by: ownerAId, accepted_at: "2001-01-01T00:00:00Z" }).eq("id", id).select();
    expect(forged.error).toBeNull();
    const r = await row(id);
    expect(r.accepted_by).toBe(staffAId);
    expect(new Date(r.accepted_at!).getFullYear()).toBeGreaterThan(2020);
    // izmjena vremena bez promjene statusa je zabranjena
    const t = await staffA.from("orders").update({ ready_at: new Date().toISOString() }).eq("id", id).select();
    expect(t.error).not.toBeNull();
    // završna stanja se ne mogu pomjeriti
    const done = await mkOrder(A, tblA, "served");
    expect((await staffA.from("orders").update({ status: "ready" }).eq("id", done).select()).error).not.toBeNull();
    expect((await row(done)).status).toBe("served");
  });

  it("test_AS_130_reject_requires_a_reason", async () => {
    const id = await mkOrder(A, tblA);
    for (const bad of [undefined, "", "   "]) {
      expect((await setStatus(staffA, id, "rejected", bad)).data).toEqual({ ok: false, error: "reason_required" });
    }
    expect((await setStatus(staffA, id, "rejected", "x".repeat(301))).data).toEqual({ ok: false, error: "reason_too_long" });
    // direktan UPDATE bez razloga takođe pada u bazi
    const direct = await staffA.from("orders").update({ status: "rejected" }).eq("id", id).select();
    expect(direct.error).not.toBeNull();
    expect((await row(id)).status).toBe("pending");
    expect((await setStatus(staffA, id, "rejected", "  Nema artikla ")).data).toEqual({ ok: true, status: "rejected" });
    const r = await row(id);
    expect(r.reject_reason).toBe("Nema artikla");
    expect(r.rejected_at).not.toBeNull();
    // odbijena porudžbina je završna
    expect((await setStatus(staffA, id, "accepted")).data).toEqual({ ok: false, error: "invalid_transition" });
  });

  const BLANKS: Record<string, string> = {
    tab: "\t\t", newline: "\n\r\n", nbsp: "\u00a0\u00a0", mixed: " \t\n\u00a0 ", zeroWidth: "\u200b\ufeff",
  };

  it("test_AS_130_whitespace_only_reason_is_rejected_via_rpc_for_every_kind_of_blank", async () => {
    for (const [kind, bad] of Object.entries(BLANKS)) {
      const id = await mkOrder(A, tblA);
      expect((await setStatus(staffA, id, "rejected", bad)).data, kind).toEqual({ ok: false, error: "reason_required" });
      expect((await row(id)).status, kind).toBe("pending");
    }
  });

  it("test_AS_130_whitespace_only_reason_is_rejected_via_direct_update_for_every_kind_of_blank", async () => {
    for (const [kind, bad] of Object.entries(BLANKS)) {
      const id = await mkOrder(A, tblA);
      const res = await staffA.from("orders").update({ status: "rejected", reject_reason: bad }).eq("id", id).select();
      expect(res.error, kind).not.toBeNull();
      expect((await row(id)).status, kind).toBe("pending");
    }
  });

  it("test_AS_130_valid_reason_is_trimmed_of_all_whitespace_via_rpc_and_direct_update", async () => {
    const a = await mkOrder(A, tblA);
    expect((await setStatus(staffA, a, "rejected", "\t\u00a0 Nema artikla \n")).data).toEqual({ ok: true, status: "rejected" });
    expect((await row(a)).reject_reason).toBe("Nema artikla");
    const b = await mkOrder(A, tblA);
    const res = await staffA.from("orders").update({ status: "rejected", reject_reason: "\n\u00a0Zatvoreno\t" }).eq("id", b).select();
    expect(res.error).toBeNull();
    expect((await row(b)).reject_reason).toBe("Zatvoreno");
  });

  it("test_AS_139_client_cannot_set_staff_names_on_insert", async () => {
    const forgedAccepted = await staffA.from("orders").insert({ venue_id: A, table_id: tblA, device_token: "dev-f150-aaaaaaaa", accepted_by_name: "Lažni" });
    expect(forgedAccepted.error?.message).toContain("čekanju");
    const forgedServed = await staffA.from("orders").insert({ venue_id: A, table_id: tblA, device_token: "dev-f150-aaaaaaaa", served_by_name: "Lažni" });
    expect(forgedServed.error?.message).toContain("čekanju");
    const none = await admin.from("orders").select("id").eq("venue_id", A).or("accepted_by_name.eq.Lažni,served_by_name.eq.Lažni");
    expect(none.data ?? []).toHaveLength(0);
  });

  it("test_AS_061_guest_cannot_change_status_directly_or_via_rpc", async () => {
    const id = await mkOrder(A, tblA);
    const upd = await anon.from("orders").update({ status: "accepted" }).eq("id", id).select();
    expect(upd.error !== null || (upd.data ?? []).length === 0).toBe(true);
    const rpc = await setStatus(anon, id, "accepted");
    expect(rpc.error).not.toBeNull();
    expect((await anon.from("orders").insert({ venue_id: A, table_id: tblA, device_token: "dev-f050-aaaaaaaa" })).error).not.toBeNull();
    expect((await row(id)).status).toBe("pending");
  });

  it("test_AS_131_staff_of_another_venue_cannot_change_status_and_other_venue_is_untouched", async () => {
    const idA = await mkOrder(A, tblA);
    const idB = await mkOrder(B, tblB);
    expect((await setStatus(ownerB, idA, "accepted")).data).toEqual({ ok: false, error: "not_found" });
    const direct = await ownerB.from("orders").update({ status: "accepted" }).eq("id", idA).select();
    expect((direct.data ?? []).length).toBe(0);
    expect((await row(idA)).status).toBe("pending");
    // radnja u lokalu A ne dira lokal B
    await setStatus(staffA, idA, "accepted");
    expect((await row(idB)).status).toBe("pending");
    expect((await row(idB)).accepted_by).toBeNull();
    // nepostojeća porudžbina
    expect((await setStatus(staffA, "00000000-0000-0000-0000-000000000000", "accepted")).data).toEqual({ ok: false, error: "not_found" });
  });
});
