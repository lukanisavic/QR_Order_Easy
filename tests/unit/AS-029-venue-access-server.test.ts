// @vitest-environment node
// F014: getVenueAccess / requirePanelAccess / logout protiv žive baze (prefiks test-).
import nextEnv from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const have = Boolean(url && anonKey && secret);
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

const state = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => state.client }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { registerOwner } from "@/lib/auth/register-owner";
import { getVenueAccess, requirePanelAccess } from "@/lib/auth/venue-access.server";
import { logout as logoutAction } from "@/lib/auth/logout";

describe("F014 server provjera (mock klijent bez prijave)", () => {
  it("test_AS_029_anonymous_user_gets_anonymous_access", async () => {
    state.client = { auth: { getUser: async () => ({ data: { user: null } }) } };
    expect((await getVenueAccess()).kind).toBe("anonymous");
    await expect(requirePanelAccess()).rejects.toThrow("REDIRECT:/prijava");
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
  const sfx = Date.now().toString(36);
  const users: string[] = [];
  const venues: string[] = [];
  const clients: Record<string, SupabaseClient> = {};
  const ids: Record<string, string> = {};

  async function mk(tag: string) {
    const email = `test-f14-${tag}-${sfx}@example.invalid`;
    const r = await registerOwner(admin, {
      username: `test.f14${tag}.${sfx}`.slice(0, 30),
      email,
      password: "Lozinka-123",
      venueName: `test-f14 ${tag} ${sfx}`,
    });
    if (!r.ok) throw new Error(`register ${tag} failed`);
    users.push(r.data.userId);
    venues.push(r.data.venueId);
    ids[tag] = r.data.venueId;
    const c = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
    const s = await c.auth.signInWithPassword({ email, password: "Lozinka-123" });
    expect(s.error).toBeNull();
    clients[tag] = c;
  }

  beforeAll(async () => {
    await mk("pend");
    await mk("rej");
    await mk("ok");
    await admin.from("venues").update({ status: "rejected" }).eq("id", ids.rej);
    await admin.from("venues").update({ status: "active" }).eq("id", ids.ok);
  });
  afterAll(async () => {
    for (const id of venues) await admin.from("venues").delete().eq("id", id);
    for (const id of users) await admin.auth.admin.deleteUser(id);
  });

  it("test_AS_029_signed_in_pending_owner_cannot_reach_panel", async () => {
    state.client = clients.pend;
    const a = await getVenueAccess();
    expect(a.kind).toBe("pending");
    await expect(requirePanelAccess()).rejects.toThrow("REDIRECT:/na-cekanju");
  });
  it("test_AS_045_signed_in_rejected_owner_cannot_reach_panel", async () => {
    state.client = clients.rej;
    expect((await getVenueAccess()).kind).toBe("rejected");
    await expect(requirePanelAccess()).rejects.toThrow("REDIRECT:/na-cekanju");
  });
  it("test_AS_029_side_effect_other_venue_owner_is_not_affected_and_data_untouched", async () => {
    state.client = clients.ok;
    const a = await requirePanelAccess();
    expect(a.kind).toBe("allowed");
    const { data } = await admin.from("venues").select("id,status").in("id", venues);
    const st = Object.fromEntries((data ?? []).map((v) => [v.id, v.status]));
    expect(st[ids.pend]).toBe("pending");
    expect(st[ids.rej]).toBe("rejected");
    expect(st[ids.ok]).toBe("active");
  });
});
