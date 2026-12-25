import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { getSentryOptions, resetSentryWarning, TRACES_SAMPLE_RATE } from "@/lib/sentry";

const DSN = "https://k@o1.ingest.de.sentry.io/1";

beforeEach(() => {
  vi.resetModules();
  resetSentryWarning();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.doUnmock("@sentry/nextjs");
  vi.doUnmock("next/navigation");
  vi.restoreAllMocks();
});

describe("AS-167 greške se bilježe u Sentry", () => {
  it("test_AS_167_options_enabled_when_dsn_set", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    expect(getSentryOptions(DSN)).toMatchObject({ dsn: DSN, tracesSampleRate: 0.1, environment: "production" });
    expect(TRACES_SAMPLE_RATE).toBe(0.1);
  });

  it("test_AS_167_environment_falls_back_to_node_env", () => {
    vi.stubEnv("VERCEL_ENV", undefined as unknown as string);
    delete process.env.VERCEL_ENV;
    expect(getSentryOptions(DSN)?.environment).toBe(process.env.NODE_ENV);
  });

  it("test_AS_167_browser_environment_is_preview_on_a_preview_deploy", () => {
    // browser nema VERCEL_ENV, samo ugrađeni NEXT_PUBLIC_VERCEL_ENV
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    vi.stubEnv("NODE_ENV", "production");
    expect(getSentryOptions(DSN)?.environment).toBe("preview");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "");
    expect(getSentryOptions(DSN)?.environment).toBe("production");
  });

  it("test_AS_167_disabled_when_dsn_missing_or_blank", () => {
    expect(getSentryOptions(undefined)).toBeNull();
    expect(getSentryOptions("")).toBeNull();
    expect(getSentryOptions("   ")).toBeNull();
  });

  it("test_AS_167_warns_once_in_production_when_dsn_blank", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "production");
    getSentryOptions("");
    getSentryOptions(undefined);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("test_AS_167_no_warning_outside_production_or_when_dsn_set", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "development");
    getSentryOptions("");
    vi.stubEnv("NODE_ENV", "production");
    getSentryOptions(DSN);
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    ["server", "../../sentry.server.config"],
    ["edge", "../../sentry.edge.config"],
  ])("test_AS_167_%s_config_inits_only_with_dsn", async (_n, path) => {
    const init = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ init }));
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    await import(/* @vite-ignore */ path);
    expect(init).not.toHaveBeenCalled();
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    await import(/* @vite-ignore */ path);
    expect(init).toHaveBeenCalledTimes(1);
    expect(init.mock.calls[0][0]).toMatchObject({ dsn: DSN, dataCollection: { userInfo: false, cookies: false, httpBodies: [] } });
  });

  it("test_AS_167_client_config_inits_with_public_dsn", async () => {
    const init = vi.fn();
    const captureRouterTransitionStart = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ init, captureRouterTransitionStart }));
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    const mod = await import("@/instrumentation-client");
    expect(init).toHaveBeenCalledTimes(1);
    expect(init.mock.calls[0][0]).toMatchObject({ dsn: DSN });
    expect(mod.onRouterTransitionStart).toBe(captureRouterTransitionStart);
  });

  it("test_AS_167_client_config_does_not_init_without_dsn", async () => {
    const init = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ init, captureRouterTransitionStart: vi.fn() }));
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    await import("@/instrumentation-client");
    expect(init).not.toHaveBeenCalled();
  });

  it.each(["nodejs", "edge"])("test_AS_167_register_inits_sentry_under_%s_runtime", async (rt) => {
    const init = vi.fn();
    const captureRequestError = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ init, captureRequestError }));
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_RUNTIME", rt);
    const mod = await import("@/instrumentation");
    await mod.register();
    expect(init).toHaveBeenCalledTimes(1);
    expect(init.mock.calls[0][0]).toMatchObject({ dsn: DSN });
    expect(mod.onRequestError).toBe(captureRequestError);
  });

  it("test_AS_167_register_does_nothing_for_unknown_runtime", async () => {
    const init = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ init, captureRequestError: vi.fn() }));
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_RUNTIME", "");
    const mod = await import("@/instrumentation");
    await mod.register();
    expect(init).not.toHaveBeenCalled();
  });

  it("test_AS_167_test_route_throws_in_dev_and_404_in_production", async () => {
    vi.doMock("next/navigation", () => ({
      notFound: () => {
        throw new Error("NEXT_NOT_FOUND");
      },
    }));
    const { default: Page } = await import("@/app/dev/sentry-test/page");
    vi.stubEnv("NODE_ENV", "development");
    await expect(Page()).rejects.toThrow("Sentry probna greška");
    vi.stubEnv("NODE_ENV", "production");
    await expect(Page()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
