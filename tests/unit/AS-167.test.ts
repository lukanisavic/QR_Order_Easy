import { describe, it, expect, vi } from "vitest";
import { getSentryOptions, TRACES_SAMPLE_RATE } from "@/lib/sentry";

describe("AS-167 greške se bilježe u Sentry", () => {
  it("test_AS_167_options_enabled_when_dsn_set", () => {
    const o = getSentryOptions("https://k@o1.ingest.de.sentry.io/1");
    expect(o).toEqual({
      dsn: "https://k@o1.ingest.de.sentry.io/1",
      tracesSampleRate: 0.1,
      sendDefaultPii: false,
    });
    expect(TRACES_SAMPLE_RATE).toBe(0.1);
  });

  it("test_AS_167_disabled_when_dsn_missing_or_blank", () => {
    expect(getSentryOptions(undefined)).toBeNull();
    expect(getSentryOptions("")).toBeNull();
    expect(getSentryOptions("   ")).toBeNull();
  });

  it("test_AS_167_server_config_inits_only_with_dsn", async () => {
    const init = vi.fn();
    vi.doMock("@sentry/nextjs", () => ({ init }));
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    await import("../../sentry.server.config");
    expect(init).not.toHaveBeenCalled();
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "https://k@o1.ingest.de.sentry.io/1");
    await import("../../sentry.server.config");
    expect(init).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs();
    vi.doUnmock("@sentry/nextjs");
  });

  it("test_AS_167_register_loads_runtime_config_and_exports_request_hook", async () => {
    vi.doMock("@sentry/nextjs", () => ({ init: vi.fn(), captureRequestError: vi.fn() }));
    vi.resetModules();
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    const mod = await import("@/instrumentation");
    await expect(mod.register()).resolves.toBeUndefined();
    vi.stubEnv("NEXT_RUNTIME", "edge");
    await expect(mod.register()).resolves.toBeUndefined();
    expect(typeof mod.onRequestError).toBe("function");
    vi.unstubAllEnvs();
    vi.doUnmock("@sentry/nextjs");
  });

  it("test_AS_167_test_route_throws_in_dev_and_404_in_production", async () => {
    vi.doMock("next/navigation", () => ({
      notFound: () => {
        throw new Error("NEXT_NOT_FOUND");
      },
    }));
    vi.resetModules();
    const { default: Page } = await import("@/app/dev/sentry-test/page");
    vi.stubEnv("NODE_ENV", "development");
    await expect(Page()).rejects.toThrow("Sentry probna greška");
    vi.stubEnv("NODE_ENV", "production");
    await expect(Page()).rejects.toThrow("NEXT_NOT_FOUND");
    vi.unstubAllEnvs();
    vi.doUnmock("next/navigation");
  });
});
