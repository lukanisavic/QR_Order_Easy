// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { smokeRequirement } from "../helpers/smoke-requirements";

const updateSession = vi.fn(async () => NextResponse.next());
vi.mock("@/lib/supabase/session", () => ({ updateSession }));

let probeHeader: string | null = null;
vi.mock("next/headers", () => ({ headers: async () => new Headers(probeHeader ? { "x-probe-token": probeHeader } : {}) }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const TOKEN = "probe-token-0123456789";
beforeEach(() => {
  vi.stubEnv("SENTRY_PROBE_TOKEN", TOKEN);
  updateSession.mockClear();
  probeHeader = null;
});
afterEach(() => vi.unstubAllEnvs());

const visit = async (qs: string, headers: Record<string, string> = {}) => {
  const { proxy } = await import("@/proxy");
  return proxy(new NextRequest(`http://localhost:3000/dev/sentry-probe${qs}`, { headers }));
};

describe("AS-167 probna stranica: pravi 404 bez tokena, token nikad iz adrese", () => {
  it("test_AS_167_probe_page_without_token_answers_404_status", async () => {
    expect((await visit("?id=abc123-xyz")).status).toBe(404);
    expect((await visit("?id=abc123-xyz", { "x-probe-token": "wrong-token-0123456789" })).status).toBe(404);
  });
  it("test_AS_167_probe_token_in_query_string_is_not_accepted", async () => {
    expect((await visit(`?id=abc123-xyz&token=${TOKEN}`)).status).toBe(404);
  });
  it("test_AS_167_probe_page_is_404_when_probe_is_not_configured", async () => {
    vi.stubEnv("SENTRY_PROBE_TOKEN", "");
    expect((await visit("?id=abc123-xyz", { "x-probe-token": TOKEN })).status).toBe(404);
  });
  it("test_AS_167_probe_page_with_header_token_is_let_through", async () => {
    expect((await visit("?id=abc123-xyz", { "x-probe-token": TOKEN })).status).toBe(200);
    expect(updateSession).toHaveBeenCalledTimes(1);
  });
  it("test_AS_167_probe_page_itself_also_requires_the_header", async () => {
    const { default: Page } = await import("@/app/dev/sentry-probe/page");
    const inner = Page({ searchParams: Promise.resolve({ id: "abc123-xyz" }) }).props.children;
    await expect(inner.type(inner.props)).rejects.toThrow("NOT_FOUND");
    probeHeader = TOKEN;
    expect((await inner.type(inner.props)).props).toEqual({ id: "abc123-xyz" });
  });
});

describe("AS-167 smoke provjera bez tajne nikad nije prošla", () => {
  const needs = ["SENTRY_AUTH_TOKEN", "SENTRY_ORG"];
  it("test_AS_167_missing_secret_fails_under_smoke_or_ci", () => {
    for (const env of [{ SMOKE: "1" }, { CI: "true", SENTRY_ORG: "org" }]) {
      expect(smokeRequirement(env, needs).mode).toBe("fail");
    }
    expect(smokeRequirement({ SMOKE: "1", SENTRY_ORG: "org" }, needs).missing).toEqual(["SENTRY_AUTH_TOKEN"]);
  });
  it("test_AS_167_missing_secret_is_skipped_outside_strict_mode_and_runs_when_present", () => {
    expect(smokeRequirement({}, needs).mode).toBe("skip");
    expect(smokeRequirement({ CI: "true", SENTRY_AUTH_TOKEN: "a", SENTRY_ORG: "b" }, needs).mode).toBe("run");
  });
});
