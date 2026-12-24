import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { decideRedirect, isProtectedPath } from "@/lib/supabase/route-guard";

const claimsMock = vi.fn();
const userMock = vi.fn(async () => ({ data: { user: { id: "u1" } }, error: null }));
const setAllCapture: { fn?: (l: { name: string; value: string; options?: object }[]) => void } = {};
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_u: string, _k: string, o: { cookies: { setAll: typeof setAllCapture.fn } }) => {
    setAllCapture.fn = o.cookies.setAll;
    return { auth: { getClaims: claimsMock, getUser: userMock } };
  },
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
  it("test_AS_036_side_effect_no_other_routes_protected", () => {
    expect(isProtectedPath("/api/health")).toBe(false);
  });
});
