// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const captureException = vi.fn(() => "evt-123");
const flush = vi.fn(async () => true);
const tags: Record<string, string> = {};
vi.mock("@sentry/nextjs", () => ({
  withScope: (cb: (s: { setTag: (k: string, v: string) => void }) => void) => cb({ setTag: (k, v) => { tags[k] = v; } }),
  captureException,
  flush,
}));
vi.mock("next/server", () => ({ connection: async () => {} }));

const TOKEN = "probe-token-0123456789";
beforeEach(() => {
  captureException.mockReset();
  for (const k of Object.keys(tags)) delete tags[k];
});
afterEach(() => vi.unstubAllEnvs());

const call = async (headers: Record<string, string>, qs = "?id=abc123-xyz") => {
  const { GET } = await import("@/app/api/dev/sentry-probe/route");
  return GET(new Request(`http://x/api/dev/sentry-probe${qs}`, { headers }));
};

describe("AS-167 čuvana probna ruta šalje označenu grešku u Sentry", () => {
  it("test_AS_167_probe_returns_404_and_captures_nothing_without_token_env", async () => {
    vi.stubEnv("SENTRY_PROBE_TOKEN", "");
    expect((await call({ "x-probe-token": TOKEN })).status).toBe(404);
    expect(captureException).not.toHaveBeenCalled();
  });
  it("test_AS_167_probe_returns_404_with_wrong_or_missing_header", async () => {
    vi.stubEnv("SENTRY_PROBE_TOKEN", TOKEN);
    expect((await call({})).status).toBe(404);
    expect((await call({ "x-probe-token": "wrong-token-0123456789" })).status).toBe(404);
    expect(captureException).not.toHaveBeenCalled();
  });
  it("test_AS_167_probe_rejects_missing_or_unsafe_id", async () => {
    vi.stubEnv("SENTRY_PROBE_TOKEN", TOKEN);
    expect((await call({ "x-probe-token": TOKEN }, "")).status).toBe(404);
    expect((await call({ "x-probe-token": TOKEN }, "?id=a b<script>")).status).toBe(404);
    expect(captureException).not.toHaveBeenCalled();
  });
  it("test_AS_167_probe_with_valid_token_captures_tagged_error_and_flushes", async () => {
    vi.stubEnv("SENTRY_PROBE_TOKEN", TOKEN);
    const res = await call({ "x-probe-token": TOKEN });
    expect(res.status).toBe(200);
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(tags).toMatchObject({ probe_id: "abc123-xyz", probe_side: "server" });
    expect(flush).toHaveBeenCalled();
    expect(await res.json()).toMatchObject({ ok: true, eventId: "evt-123", flushed: true });
  });
  it("test_AS_167_short_probe_token_is_never_accepted", async () => {
    vi.stubEnv("SENTRY_PROBE_TOKEN", "short");
    expect((await call({ "x-probe-token": "short" })).status).toBe(404);
  });
});
