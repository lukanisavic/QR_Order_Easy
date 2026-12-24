import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config } from "@/proxy";
import { isProtectedPath } from "@/lib/supabase/route-guard";

const claimsMock = vi.fn();
const userMock = vi.fn();
const setAllCapture: { fn?: (l: { name: string; value: string; options?: object }[], h?: Record<string, string>) => void } = {};
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_u: string, _k: string, o: { cookies: { setAll: typeof setAllCapture.fn } }) => {
    setAllCapture.fn = o.cookies.setAll;
    return { auth: { getClaims: claimsMock, getUser: userMock } };
  },
}));

function setEnv() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url });

describe("AS-036 proxy matcher", () => {
  it("test_AS_036_matcher_covers_protected_routes_and_assets_under_them", () => {
    for (const u of ["/admin/lokali/mexico", "/osoblje/svg", "/panel/x.png", "/admin/x.png", "/admin", "/admin/"]) {
      expect(matches(u), u).toBe(true);
    }
  });
  it("test_AS_036_matcher_skips_unprotected_lookalike_assets", () => {
    // /admin.png i /paneli/x.png nisu zaštićene putanje (nema granice "/" iza prefiksa), pa smiju zaobići proxy
    for (const u of ["/admin.png", "/paneli/x.png", "/osoblje.svg"]) {
      expect(matches(u), u).toBe(false);
      expect(isProtectedPath(u), u).toBe(false);
    }
  });
  it("test_AS_036_matcher_skips_static_assets", () => {
    for (const u of ["/_next/static/a.js", "/logo.png", "/favicon.ico"]) {
      expect(matches(u), u).toBe(false);
    }
    // neizbjegnuta tačka: "faviconXico" ne smije biti izuzet
    expect(matches("/faviconXico")).toBe(true);
  });
});

describe("AS-036 proxy fail-closed i zaglavlja", () => {
  it("test_AS_036_getClaims_throws_on_protected_path_never_passes_through", async () => {
    setEnv();
    claimsMock.mockRejectedValue(new Error("boom"));
    const { proxy } = await import("@/proxy");
    const res = await proxy(new NextRequest("http://localhost:3000/panel"));
    expect(res.status === 500 || res.status === 307).toBe(true);
    expect(res.status).toBe(307);
  });
  it("test_AS_036_getClaims_error_on_protected_path_redirects", async () => {
    setEnv();
    claimsMock.mockResolvedValue({ data: null, error: new Error("bad") });
    const { proxy } = await import("@/proxy");
    const res = await proxy(new NextRequest("http://localhost:3000/admin"));
    expect(res.status).toBe(307);
  });
  it("test_AS_036_claims_together_with_error_still_redirects", async () => {
    setEnv();
    claimsMock.mockResolvedValue({ data: { claims: { sub: "u1" } }, error: new Error("expired") });
    const { proxy } = await import("@/proxy");
    const res = await proxy(new NextRequest("http://localhost:3000/panel"));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location") as string).pathname).toBe("/prijava");
  });
  it("test_AS_036_missing_supabase_env_fails_closed_with_error_not_pass_through", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    const { proxy } = await import("@/proxy");
    await expect(proxy(new NextRequest("http://localhost:3000/panel"))).rejects.toThrow("NEXT_PUBLIC_SUPABASE_URL");
  });
  it("test_AS_036_anonymous_redirect_has_no_store_cache_control", async () => {
    setEnv();
    claimsMock.mockResolvedValue({ data: null, error: null });
    const { proxy } = await import("@/proxy");
    const res = await proxy(new NextRequest("http://localhost:3000/osoblje"));
    expect(res.status).toBe(307);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
  it("test_AS_036_setAll_headers_copied_to_redirect_and_passthrough", async () => {
    setEnv();
    claimsMock.mockImplementation(async () => {
      setAllCapture.fn!([{ name: "sb", value: "1" }], { "x-sb-h": "yes" });
      return { data: null, error: null };
    });
    const { proxy } = await import("@/proxy");
    const red = await proxy(new NextRequest("http://localhost:3000/panel"));
    expect(red.headers.get("x-sb-h")).toBe("yes");
    const pub = await proxy(new NextRequest("http://localhost:3000/"));
    expect(pub.headers.get("x-sb-h")).toBe("yes");
  });
});

describe("AS-040 opozvana sesija u proxy-ju (F133)", () => {
  it("test_AS_040_valid_signature_but_revoked_session_is_redirected_on_panel_osoblje_admin", async () => {
    setEnv();
    claimsMock.mockResolvedValue({ data: { claims: { sub: "u1" } }, error: null });
    userMock.mockResolvedValue({ data: { user: null }, error: new Error("session_not_found") });
    const { proxy } = await import("@/proxy");
    for (const path of ["/panel", "/panel/proizvodi", "/osoblje", "/admin", "/admin/lokali/x"]) {
      const res = await proxy(new NextRequest(`http://localhost:3000${path}`));
      expect(res.status, path).toBe(307);
      expect(new URL(res.headers.get("location") as string).pathname).toBe("/prijava");
    }
  });
  it("test_AS_040_live_session_passes_and_getUser_is_not_called_on_public_pages", async () => {
    setEnv();
    claimsMock.mockResolvedValue({ data: { claims: { sub: "u1" } }, error: null });
    userMock.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    const { proxy } = await import("@/proxy");
    expect((await proxy(new NextRequest("http://localhost:3000/panel"))).status).toBe(200);
    expect(userMock).toHaveBeenCalledTimes(1);
    userMock.mockClear();
    expect((await proxy(new NextRequest("http://localhost:3000/"))).status).toBe(200);
    expect(userMock).not.toHaveBeenCalled();
  });
  it("test_AS_040_getUser_throwing_fails_closed", async () => {
    setEnv();
    claimsMock.mockResolvedValue({ data: { claims: { sub: "u1" } }, error: null });
    userMock.mockRejectedValue(new Error("net"));
    const { proxy } = await import("@/proxy");
    expect((await proxy(new NextRequest("http://localhost:3000/osoblje"))).status).toBe(307);
  });
});

describe("AS-036 normalizacija putanje", () => {
  it("test_AS_036_encoded_and_double_slash_paths_are_protected", () => {
    for (const p of ["//admin", "/%61dmin", "/admin//x", "/panel%2Fmeni", "/osoblje/", "/\\admin", String.raw`/\admin`]) {
      expect(isProtectedPath(p), p).toBe(true);
    }
    for (const p of ["/adminx", "/%E0%A4%A", "/"]) expect(isProtectedPath(p), p).toBe(false);
  });
});
