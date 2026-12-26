// @vitest-environment node
/** F230 (AS-119): red loga mora reći je li server bio hladan i koliko je trajalo otvaranje veze, bez tokena i naziva. */
import { channel } from "node:diagnostics_channel";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const HOST = "x.supabase.co";
const connect = (host: string) => {
  channel("undici:client:beforeConnect").publish({ connectParams: { hostname: host } });
  channel("undici:client:connected").publish({ connectParams: { hostname: host } });
};

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", `https://${HOST}`);
  delete (globalThis as { __serverInitMs?: number }).__serverInitMs;
});
afterEach(() => vi.unstubAllEnvs());

describe("AS-119 mjerenje hladnog starta", () => {
  it("test_AS_119_only_the_first_menu_request_of_a_server_is_marked_cold", async () => {
    const { startGuestTiming } = await import("@/lib/guest/timing");
    expect(startGuestTiming()()).toMatch(/^start=cold up=\d+ms /);
    expect(startGuestTiming()()).toMatch(/^start=warm up=\d+ms /);
  });

  it("test_AS_119_connection_time_is_reported_only_for_the_database_and_only_when_new", async () => {
    const { startGuestTiming } = await import("@/lib/guest/timing");
    const first = startGuestTiming();
    connect(HOST);
    expect(first()).toMatch(/ conn=\d+ms$/);
    const second = startGuestTiming();
    connect("o1.ingest.sentry.io");
    expect(second()).toMatch(/ conn=reused$/);
  });

  it("test_AS_119_server_setup_time_is_reported", async () => {
    vi.doMock("@sentry/nextjs", () => ({ init: vi.fn(), captureRequestError: vi.fn(), captureMessage: vi.fn() }));
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await (await import("@/instrumentation")).register();
    const { startGuestTiming } = await import("@/lib/guest/timing");
    expect(startGuestTiming()()).toMatch(/ init=\d+ms /);
  });
});
