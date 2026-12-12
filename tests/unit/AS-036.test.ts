import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { decideRedirect, isProtectedPath } from "@/lib/supabase/route-guard";
import { getPublicSupabaseEnv, getSecretKey, requireEnv } from "@/lib/supabase/env";

const claimsMock = vi.fn();
const setAllCapture: { fn?: (l: { name: string; value: string; options?: object }[]) => void } = {};
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_u: string, _k: string, o: { cookies: { setAll: typeof setAllCapture.fn } }) => {
    setAllCapture.fn = o.cookies.setAll;
    return { auth: { getClaims: claimsMock } };
  },
  createBrowserClient: (u: string, k: string) => ({ kind: "browser", u, k }),
}));
vi.mock("server-only", () => ({}));
const cookieSet = vi.fn();
let cookieSetThrows = false;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [{ name: "a", value: "b" }],
    set: (...a: unknown[]) => {
      if (cookieSetThrows) throw new Error("readonly");
      cookieSet(...a);
    },
  }),
}));

function setEnv() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("AS-036 neprijavljen korisnik na panelu biva preusmjeren na prijavu", () => {
  it("test_AS_036_unauthenticated_panel_paths_redirect_to_login", () => {
    for (const p of ["/admin", "/admin/lokali", "/panel", "/panel/meni", "/osoblje", "/osoblje/stolovi"]) {
      expect(decideRedirect(p, "", false)).toMatch(/^\/prijava\?next=/);
    }
    expect(decideRedirect("/panel/meni", "?a=1", false)).toBe("/prijava?next=%2Fpanel%2Fmeni%3Fa%3D1");
  });

  it("test_AS_036_authenticated_user_is_not_redirected", () => {
    expect(decideRedirect("/panel", "", true)).toBeNull();
  });

  it("test_AS_036_public_and_lookalike_paths_not_protected", () => {
    for (const p of ["/", "/prijava", "/adminx", "/panelka/x", "/m/lokal/sto-1"]) {
      expect(isProtectedPath(p)).toBe(false);
      expect(decideRedirect(p, "", false)).toBeNull();
    }
  });

  it("test_AS_036_proxy_redirects_anonymous_request_with_307_to_login", async () => {
    setEnv();
    claimsMock.mockResolvedValue({ data: null });
    const { proxy } = await import("@/proxy");
    const res = await proxy(new NextRequest("http://localhost:3000/panel/meni"));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/prijava");
  });

  it("test_AS_036_proxy_lets_authenticated_and_public_requests_through_and_copies_cookies", async () => {
    setEnv();
    const { proxy } = await import("@/proxy");
    claimsMock.mockResolvedValue({ data: { claims: { sub: "u1" } } });
    const ok = await proxy(new NextRequest("http://localhost:3000/admin"));
    expect(ok.headers.get("location")).toBeNull();
    claimsMock.mockResolvedValue({ data: null });
    const pub = await proxy(new NextRequest("http://localhost:3000/"));
    expect(pub.headers.get("location")).toBeNull();
    // refresh tokena tokom redirecta: kolačići se prenose
    claimsMock.mockImplementation(async () => {
      setAllCapture.fn!([{ name: "sb-token", value: "v", options: {} }]);
      return { data: null };
    });
    const red = await proxy(new NextRequest("http://localhost:3000/osoblje"));
    expect(red.status).toBe(307);
    expect(red.cookies.get("sb-token")?.value).toBe("v");
  });
});

describe("AS-036 failure branches: env i klijenti", () => {
  it("test_AS_036_missing_env_error_names_variable_not_value", () => {
    expect(() => requireEnv("SUPABASE_SECRET_KEY", undefined)).toThrow("SUPABASE_SECRET_KEY");
    expect(() => requireEnv("SUPABASE_SECRET_KEY", "  ")).toThrow(/Nedostaje/);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(() => getPublicSupabaseEnv()).toThrow("NEXT_PUBLIC_SUPABASE_URL");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    expect(() => getSecretKey()).toThrow("SUPABASE_SECRET_KEY");
  });

  it("test_AS_036_browser_server_admin_clients_are_created", async () => {
    setEnv();
    const { createClient: browser } = await import("@/lib/supabase/client");
    expect(browser()).toMatchObject({ kind: "browser", k: "sb_publishable_test" });
    const { createClient: server } = await import("@/lib/supabase/server");
    const s = await server();
    expect(s.auth).toBeDefined();
    setAllCapture.fn!([{ name: "c", value: "1", options: {} }]);
    expect(cookieSet).toHaveBeenCalledWith("c", "1", {});
    cookieSetThrows = true;
    expect(() => setAllCapture.fn!([{ name: "c", value: "1" }])).not.toThrow();
    cookieSetThrows = false;
    const { createAdminClient } = await import("@/lib/supabase/admin");
    expect(createAdminClient().auth).toBeDefined();
  });

  it("test_AS_036_side_effect_no_other_routes_protected", () => {
    expect(isProtectedPath("/api/health")).toBe(false);
  });
});
