// @vitest-environment node
// F206 (AS-167): kvar koji korisnik vidi samo kao opštu poruku mora stići u Sentry; obična odjavljenost ne smije.
import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  capture: vi.fn(),
  client: null as unknown,
  ssr: null as unknown, // null = pravi @supabase/ssr klijent
}));
vi.mock("@sentry/nextjs", () => ({ captureException: m.capture, captureMessage: vi.fn(), flush: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => m.client }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => m.client }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (k: string) => k }));
vi.mock("@supabase/ssr", async (orig) => {
  const real = await orig<typeof import("@supabase/ssr")>();
  return { ...real, createServerClient: (...a: Parameters<typeof real.createServerClient>) => m.ssr ?? real.createServerClient(...a) };
});

import { loginAction } from "@/app/(auth)/prijava/actions";
import { VenueStatsSection } from "@/components/admin/venue-stats-section";
import { login } from "@/lib/auth/login";
import { getVenueAccess } from "@/lib/auth/venue-access.server";
import { loadHomeSummary } from "@/lib/panel/home-summary";
import { reportFailure } from "@/lib/report-failure";
import { loadOwnerStats } from "@/lib/stats/owner-load";
import { updateSession } from "@/lib/supabase/session";

const PASSWORD = "Lozinka-F206-tajna";
const EMAIL = "gost.f206@example.test";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  m.capture.mockReset();
  m.client = null;
  m.ssr = null;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const reported = () => m.capture.mock.calls.map((c) => (c[0] as Error).message);
/** Sve što bi otišlo Sentry-ju, uključujući poruku greške. */
const sent = () => JSON.stringify(m.capture.mock.calls.map((c) => [(c[0] as Error).message, c[1]]));

const outage = () => new AuthRetryableFetchError("fetch failed", 0);
const server500 = () => new AuthApiError(`boom for ${EMAIL} ${PASSWORD}`, 500, "unexpected_failure");
const invalidCredentials = () => new AuthApiError("Invalid login credentials", 400, "invalid_credentials");

describe("AS-167 F206 prijava", () => {
  const raw = { identifier: EMAIL, password: PASSWORD };
  const run = (signIn: () => Promise<{ error: { status?: number; code?: string } | null }>) => login({} as never, signIn, raw);

  it.each([
    ["500", async () => ({ error: server500() })],
    ["no_status", async () => ({ error: { code: "x" } })],
    ["network", async () => ({ error: outage() })],
    ["thrown", async () => Promise.reject(new TypeError(`fetch failed ${PASSWORD}`))],
  ])("test_AS_167_login_%s_failure_is_reported_once_without_credentials", async (_n, signIn) => {
    expect(await run(signIn)).toEqual({ ok: false, error: "generic" });
    expect(m.capture).toHaveBeenCalledTimes(1);
    expect(reported()[0]).toMatch(/^login: /);
    expect(sent()).not.toContain(PASSWORD);
    expect(sent()).not.toContain(EMAIL);
  });

  it.each([
    ["wrong_password", invalidCredentials()],
    ["rate_limited", new AuthApiError("too many", 429, "over_request_rate_limit")],
  ])("test_AS_167_login_%s_is_not_reported", async (_n, error) => {
    await run(async () => ({ error }));
    expect(m.capture).not.toHaveBeenCalled();
  });

  it("test_AS_167_login_action_reports_a_database_failure_while_looking_up_the_username", async () => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: { code: "XX000", message: "db down" } }) };
    m.client = { from: () => q, rpc: async () => ({ data: false, error: null }) };
    const form = new FormData();
    form.set("identifier", "konobar");
    form.set("password", PASSWORD);
    expect(await loginAction(null, form)).toEqual({ ok: false, error: "generic" });
    expect(m.capture).toHaveBeenCalled();
    expect(sent()).not.toContain(PASSWORD);
  });
});

describe("AS-167 F206 getVenueAccess", () => {
  const dbError = { code: "57014", message: `timeout ${EMAIL}` };
  function client(o: { user?: boolean; authError?: unknown; profileError?: unknown; venueError?: unknown }) {
    return {
      auth: { getUser: async () => ({ data: { user: o.user ? { id: "u1" } : null }, error: o.authError ?? null }) },
      from: (table: string) => {
        const error = (table === "profiles" ? o.profileError : o.venueError) ?? null;
        const data = error ? null : table === "profiles" ? { role: "owner", venue_id: "v1" } : { status: "active" };
        const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data, error }) };
        return q;
      },
    } as never;
  }

  it.each([
    ["auth_500", { authError: server500() }, "venue access: auth check failed", "anonymous"],
    ["auth_network", { authError: outage() }, "venue access: auth check failed", "anonymous"],
    ["profile_query", { user: true, profileError: dbError }, "venue access: profile query failed", "no-profile"],
    ["venue_query", { user: true, venueError: dbError }, "venue access: venue query failed", undefined],
  ])("test_AS_167_venue_access_%s_error_is_reported", async (_n, o, message, kind) => {
    const access = await getVenueAccess(client(o));
    if (kind) expect(access.kind).toBe(kind);
    expect(reported()).toEqual([message]);
    expect(sent()).not.toContain(EMAIL);
    expect(sent()).not.toContain(PASSWORD);
  });

  it.each([
    ["logged_out_visitor", { authError: new AuthSessionMissingError() }],
    ["revoked_session", { authError: new AuthApiError("bad jwt", 403, "bad_jwt") }],
    ["signed_in_owner", { user: true }],
  ])("test_AS_167_venue_access_%s_is_not_reported", async (_n, o) => {
    await getVenueAccess(client(o));
    expect(m.capture).not.toHaveBeenCalled();
  });
});

describe("AS-167 F206 proxy provjera sesije", () => {
  const visit = (path = "/panel", cookie?: string) =>
    updateSession(new NextRequest(`http://localhost:3000${path}`, cookie ? { headers: { cookie } } : undefined));
  const claimsOk = async () => ({ data: { claims: { sub: "u1" } }, error: null });

  it.each([
    ["claims_error", { getClaims: async () => ({ data: null, error: outage() }) }],
    ["claims_throw", { getClaims: async () => Promise.reject(new TypeError("fetch failed")) }],
    ["live_check_500", { getClaims: claimsOk, getUser: async () => ({ data: { user: null }, error: server500() }) }],
  ])("test_AS_167_proxy_%s_is_reported_and_still_fails_closed", async (_n, auth) => {
    m.ssr = { auth };
    expect((await visit()).status).toBe(307);
    expect(m.capture).toHaveBeenCalledTimes(1);
    expect(reported()[0]).toMatch(/^proxy session: /);
    expect(sent()).not.toContain(EMAIL);
  });

  it.each([
    ["revoked_session", { getClaims: claimsOk, getUser: async () => ({ data: { user: null }, error: new AuthSessionMissingError() }) }],
    ["bad_refresh_token", { getClaims: async () => ({ data: null, error: new AuthApiError("no", 400, "refresh_token_not_found") }) }],
  ])("test_AS_167_proxy_%s_is_not_reported", async (_n, auth) => {
    m.ssr = { auth };
    expect((await visit()).status).toBe(307);
    expect(m.capture).not.toHaveBeenCalled();
  });

  it("test_AS_167_proxy_logged_out_visitor_is_not_reported_with_the_real_auth_client", async () => {
    const fetchMock = vi.fn(async () => Promise.reject(new TypeError("fetch failed")));
    vi.stubGlobal("fetch", fetchMock);
    expect((await visit("/panel")).status).toBe(307);
    expect((await visit("/")).status).toBe(200);
    expect(m.capture).not.toHaveBeenCalled();
  });
});

describe("AS-167 F206 statistika", () => {
  const dbError = { code: "57014", message: `canceled ${EMAIL}` };
  function client(o: { rpcError?: unknown; countError?: unknown; throws?: boolean } = {}) {
    return {
      rpc: () => ({
        range: async () => {
          if (o.throws) throw new TypeError("fetch failed");
          return o.rpcError ? { data: null, error: o.rpcError } : { data: [], error: null };
        },
      }),
      from: () => ({ select: () => ({ eq: () => ({ in: async () => ({ count: 0, error: o.countError ?? null }) }) }) }),
    } as never;
  }

  it("test_AS_167_owner_stats_failure_is_reported_once_with_the_database_code", async () => {
    expect(await loadOwnerStats(client({ rpcError: dbError }), "v1", "2026-12-25", "today", "week")).toEqual({ ok: false });
    expect(reported()).toEqual(["stats: load failed"]);
    expect(m.capture.mock.calls[0][1]).toMatchObject({ tags: { error_code: "57014" } });
    expect(sent()).not.toContain(EMAIL);
  });

  it.each([
    ["count_error", { countError: dbError }, "stats: active orders count failed"],
    ["thrown", { throws: true }, "stats: home summary threw"],
  ])("test_AS_167_home_summary_%s_is_reported", async (_n, o, message) => {
    expect(await loadHomeSummary(client(o), "v1", "2026-12-25")).toEqual({ ok: false });
    expect(reported()).toEqual([message]);
  });

  it("test_AS_167_successful_statistics_report_nothing", async () => {
    expect((await loadHomeSummary(client(), "v1", "2026-12-25")).ok).toBe(true);
    expect(m.capture).not.toHaveBeenCalled();
  });

  it("test_AS_167_admin_venue_stats_lookup_failure_is_reported", async () => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null, error: dbError }) };
    m.client = {
      auth: { getUser: async () => ({ data: { user: { id: "a" } }, error: null }) },
      from: (table: string) =>
        table === "venues" ? q : { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role: "superadmin", venue_id: null }, error: null }) }) }) },
    };
    await VenueStatsSection({ venueId: "11111111-1111-1111-1111-111111111111" });
    expect(reported()).toEqual(["stats: venue lookup failed"]);
  });
});

describe("AS-167 F206 sadržaj prijave", () => {
  it("test_AS_167_report_carries_only_short_labels_never_free_text", () => {
    reportFailure("x: failed", { name: `Error ${EMAIL}`, code: PASSWORD + " !", status: 503, message: EMAIL, details: PASSWORD });
    expect(m.capture.mock.calls[0][1]).toEqual({ tags: { area: "infrastructure", http_status: "503" }, fingerprint: ["x: failed"] });
    expect(sent()).not.toContain(EMAIL);
    expect(sent()).not.toContain(PASSWORD);
  });
});
