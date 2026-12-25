// @vitest-environment node
// F199 (FU-6): odjava mora ukloniti sesiju i kad auth server odbije globalnu odjavu. Koristi pravi @supabase/ssr
// klijent nad lažnim kolačićima i mrežom, pa test ne zavisi od toga kojim pozivima je odjava izvedena.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ jar: new Map<string, string>(), capture: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...m.jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => (value ? m.jar.set(name, value) : m.jar.delete(name)),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { logout } from "@/lib/auth/logout";

const COOKIE = "sb-logouttest-auth-token";
const session = JSON.stringify({
  access_token: "a.b.c",
  refresh_token: "r",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: "u1" },
});

let calls: string[] = [];
function fakeAuthServer(respond: () => Response | Promise<Response>) {
  vi.stubGlobal("fetch", async (input: unknown) => {
    calls.push(String(input));
    return respond();
  });
}

beforeEach(() => {
  calls = [];
  m.jar.clear();
  m.jar.set(COOKIE, session);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://logouttest.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const failure = (status: number) => () => new Response(JSON.stringify({ message: "boom" }), { status });

describe("AS-035 / AS-036 odjava uz grešku auth servera", () => {
  it.each([
    ["server_error_500", failure(500)],
    ["unavailable_503", failure(503)],
    [
      "network_down",
      () => {
        throw new TypeError("fetch failed");
      },
    ],
  ])("test_AS_035_AS_036_session_cookie_is_removed_when_global_sign_out_fails_%s", async (_n, respond) => {
    fakeAuthServer(respond);
    await expect(logout()).rejects.toThrow("REDIRECT:/prijava");
    expect(calls.some((u) => u.includes("/logout?scope=global"))).toBe(true);
    expect(m.jar.has(COOKIE)).toBe(false);
    expect(m.capture).toHaveBeenCalled();
  });

  it("test_AS_035_successful_sign_out_removes_cookie_and_reports_nothing", async () => {
    fakeAuthServer(() => new Response(null, { status: 204 }));
    await expect(logout()).rejects.toThrow("REDIRECT:/prijava");
    expect(m.jar.has(COOKIE)).toBe(false);
    expect(calls).toHaveLength(1);
    expect(m.capture).not.toHaveBeenCalled();
  });
});
