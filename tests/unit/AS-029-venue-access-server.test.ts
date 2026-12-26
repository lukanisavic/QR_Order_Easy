// @vitest-environment node
// F014: getVenueAccess / requireRole / logout protiv žive baze (prefiks test-).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { liveOpts, uniqueSuffix } from "../helpers/live-fixtures";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
const opts = liveOpts;

const state = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => state.client }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { registerOwner } from "@/lib/auth/register-owner";
import { getVenueAccess, requireRole } from "@/lib/auth/venue-access.server";
import { logout as logoutAction } from "@/lib/auth/logout";
import { retryNet } from "../helpers/retry";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

describe("F014 server provjera (mock klijent bez prijave)", () => {
  it("test_AS_029_anonymous_user_gets_anonymous_access", async () => {
    state.client = { auth: { getUser: async () => ({ data: { user: null } }) } };
    expect((await getVenueAccess()).kind).toBe("anonymous");
    await expect(requireRole("panel")).rejects.toThrow("REDIRECT:/prijava");
  });
  it("test_AS_029_user_without_profile_has_no_access", async () => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null }) };
    state.client = { auth: { getUser: async () => ({ data: { user: { id: "x" } } }) }, from: () => q };
    expect((await getVenueAccess()).kind).toBe("no-profile");
  });
  it("test_AS_029_logout_signs_out_and_redirects_to_login", async () => {
    const signOut = vi.fn(async () => ({}));
    state.client = { auth: { signOut } };
    await expect(logoutAction()).rejects.toThrow("REDIRECT:/prijava");
    expect(signOut).toHaveBeenCalled();
  });
});

describe.skipIf(!have)("F014 server provjera (živa baza)", () => {
  const admin = createClient((url ?? "http://localhost:54321"), (secret ?? "missing"), opts);
  const sfx = uniqueSuffix();
  const users: string[] = [];
  const venues: string[] = [];
  const clients: Record<string, SupabaseClient> = {};
  const ids: Record<string, string> = {};

  const mkStaff = (...a: Parameters<typeof mkStaffRaw>) => retryNet(() => mkStaffRaw(...a));
  async function mkStaffRaw(tag: string, venueId: string) {
    const email = `test-f14-${tag}-${sfx}@example.invalid`;
    const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    if (c.error || !c.data.user) throw new Error(`staff ${tag}`);
    users.push(c.data.user.id);
    const p = await admin
      .from("profiles")
      .insert({ id: c.data.user.id, role: "staff", username: `test.f14${tag}.${sfx}`.slice(0, 30), venue_id: venueId, display_name: tag });
    if (p.error) throw new Error(`staff profile ${tag}`);
    const cl = createClient(url ?? "http://localhost:54321", anonKey ?? "missing", opts);
    expect((await cl.auth.signInWithPassword({ email, password: PASSWORD })).error).toBeNull();
    clients[tag] = cl;
  }

  async function mk(tag: string) {
    const email = `test-f14-${tag}-${sfx}@example.invalid`;
    const r = await registerOwner(admin, {
      username: `test.f14${tag}.${sfx}`.slice(0, 30),
      email,
      password: PASSWORD,
      venueName: `test-f14 ${tag} ${sfx}`,
    });
    if (!r.ok) throw new Error(`register ${tag} failed`);
    users.push(r.data.userId);
    venues.push(r.data.venueId);
    ids[tag] = r.data.venueId;
    const c = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
    const s = await c.auth.signInWithPassword({ email, password: PASSWORD });
    expect(s.error).toBeNull();
    clients[tag] = c;
  }

  beforeAll(async () => {
    await mk("pend");
    await mk("rej");
    await mk("ok");
    await admin.from("venues").update({ status: "rejected" }).eq("id", ids.rej).throwOnError();
    await admin.from("venues").update({ status: "active" }).eq("id", ids.ok).throwOnError();
    await mk("dis");
    await admin.from("venues").update({ status: "disabled" }).eq("id", ids.dis).throwOnError();
    await mkStaff("stfpend", ids.pend);
    await mkStaff("stfdis", ids.dis);
    await mkStaff("stfok", ids.ok);
  }, 120000);
  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of venues) await step(admin.from("venues").delete().eq("id", id));
      for (const id of users) await step(admin.auth.admin.deleteUser(id));
    });
  });

  it("test_AS_029_signed_in_pending_owner_cannot_reach_panel", async () => {
    state.client = clients.pend;
    const a = await getVenueAccess();
    expect(a.kind).toBe("pending");
    await expect(requireRole("panel")).rejects.toThrow("REDIRECT:/na-cekanju");
  });
  it("test_AS_045_signed_in_rejected_owner_cannot_reach_panel", async () => {
    state.client = clients.rej;
    expect((await getVenueAccess()).kind).toBe("rejected");
    await expect(requireRole("panel")).rejects.toThrow("REDIRECT:/odbijen");
  });
  it("test_AS_029_side_effect_other_venue_owner_is_not_affected_and_data_untouched", async () => {
    state.client = clients.ok;
    const a = await requireRole("panel");
    expect(a.kind).toBe("allowed");
    const { data } = await admin.from("venues").select("id,status").in("id", venues);
    const st = Object.fromEntries((data ?? []).map((v) => [v.id, v.status]));
    expect(st[ids.pend]).toBe("pending");
    expect(st[ids.rej]).toBe("rejected");
    expect(st[ids.ok]).toBe("active");
  });
  const go = async (tag: string, area: "panel" | "osoblje") => {
    state.client = clients[tag];
    try {
      await requireRole(area);
      return "OK";
    } catch (e) {
      return (e as Error).message;
    }
  };
  it("test_AS_029_pending_owner_and_staff_are_redirected_from_both_areas", async () => {
    expect(await go("pend", "panel")).toBe("REDIRECT:/na-cekanju");
    expect(await go("pend", "osoblje")).toBe("REDIRECT:/na-cekanju");
    expect(await go("stfpend", "osoblje")).toBe("REDIRECT:/na-cekanju");
    expect(await go("stfpend", "panel")).toBe("REDIRECT:/na-cekanju");
  });
  it("test_AS_045_rejected_owner_is_redirected_from_both_areas", async () => {
    expect(await go("rej", "panel")).toBe("REDIRECT:/odbijen");
    expect(await go("rej", "osoblje")).toBe("REDIRECT:/odbijen");
  });
  it("test_AS_039_disabled_owner_and_staff_are_redirected_to_iskljucen", async () => {
    expect(await go("dis", "panel")).toBe("REDIRECT:/iskljucen");
    expect(await go("dis", "osoblje")).toBe("REDIRECT:/iskljucen");
    expect(await go("stfdis", "osoblje")).toBe("REDIRECT:/iskljucen");
    expect(await go("stfdis", "panel")).toBe("REDIRECT:/iskljucen");
  });
  it("test_AS_039_active_owner_and_staff_still_reach_their_own_area", async () => {
    expect(await go("ok", "panel")).toBe("OK");
    expect(await go("stfok", "osoblje")).toBe("OK");
    expect(await go("stfok", "panel")).toBe("REDIRECT:/osoblje");
  });
});
