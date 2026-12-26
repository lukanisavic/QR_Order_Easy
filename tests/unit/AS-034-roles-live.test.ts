// @vitest-environment node
// F016: guard po ulozi protiv žive baze (prefiks test-).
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

import { requireRole } from "@/lib/auth/venue-access.server";
import { retryNet } from "../helpers/retry";
import { loudCleanup } from "../helpers/loud-cleanup";
import { randomPassword } from "../helpers/e2e-accounts";

const PASSWORD = randomPassword();

describe.skipIf(!have)("F016 guard po ulozi (živa baza)", () => {
  const admin = createClient((url ?? "http://localhost:54321"), (secret ?? "missing"), opts);
  const sfx = uniqueSuffix();
  const userIds: string[] = [];
  let venueId = "";
  const clients: Record<string, SupabaseClient> = {};

  const mkUser = (...a: Parameters<typeof mkUserRaw>) => retryNet(() => mkUserRaw(...a));
  async function mkUserRaw(tag: string, role: "owner" | "staff" | "superadmin") {
    const email = `test-f16-${tag}-${sfx}@example.invalid`;
    const c = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
    if (c.error || !c.data.user) throw new Error(`user ${tag}`);
    userIds.push(c.data.user.id);
    const p = await admin.from("profiles").insert({
      id: c.data.user.id,
      role,
      username: `test.f16${tag}.${sfx}`.slice(0, 30),
      venue_id: role === "superadmin" ? null : venueId,
      display_name: tag,
    });
    if (p.error) throw new Error(`profile ${tag}: ${p.error.code}`);
    const cl = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
    const s = await cl.auth.signInWithPassword({ email, password: PASSWORD });
    expect(s.error).toBeNull();
    clients[tag] = cl;
  }

  beforeAll(async () => {
    const v = await admin.from("venues").insert({ name: `test-f16 ${sfx}`, status: "active" }).select("id").single().throwOnError();
    venueId = v.data?.id as string;
    await mkUser("own", "owner");
    await mkUser("stf", "staff");
    await mkUser("sup", "superadmin");
  }, 60000);
  afterAll(async () => {
    await loudCleanup(async (step) => {
      for (const id of userIds) await step(admin.from("profiles").delete().eq("id", id));
      for (const id of userIds) await step(admin.auth.admin.deleteUser(id));
      if (venueId) await step(admin.from("venues").delete().eq("id", venueId));
    });
  }, 60000);

  const go = async (tag: string, area: "admin" | "panel" | "osoblje") => {
    state.client = clients[tag];
    try {
      await requireRole(area);
      return "OK";
    } catch (e) {
      return (e as Error).message;
    }
  };

  it("test_AS_034_each_role_gets_own_area_only", async () => {
    expect(await go("sup", "admin")).toBe("OK");
    expect(await go("own", "panel")).toBe("OK");
    expect(await go("stf", "osoblje")).toBe("OK");
  });
  it("test_AS_037_owner_and_staff_cannot_open_admin", async () => {
    expect(await go("own", "admin")).toBe("REDIRECT:/panel");
    expect(await go("stf", "admin")).toBe("REDIRECT:/osoblje");
  });
  it("test_AS_038_staff_cannot_open_owner_panel", async () => {
    expect(await go("stf", "panel")).toBe("REDIRECT:/osoblje");
  });
  it("test_AS_036_anonymous_is_sent_to_login", async () => {
    state.client = createClient((url ?? "http://localhost:54321"), (anonKey ?? "missing"), opts);
    await expect(requireRole("panel")).rejects.toThrow("REDIRECT:/prijava");
  });
  it("test_AS_035_after_sign_out_session_is_gone_and_guard_redirects_to_login", async () => {
    await clients.own.auth.signOut();
    state.client = clients.own;
    await expect(requireRole("panel")).rejects.toThrow("REDIRECT:/prijava");
  });
});
