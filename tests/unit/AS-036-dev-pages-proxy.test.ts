// @vitest-environment node
// F199 (iz F196): razvojne stranice u produkciji moraju vratiti HTTP 404 (status daje proxy, ne stranica).
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims: async () => ({ data: null }), getUser: async () => ({ data: { user: null } }) } }),
}));
afterEach(() => vi.unstubAllEnvs());

function run(path: string, nodeEnv: string) {
  vi.stubEnv("NODE_ENV", nodeEnv);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  return proxy(new NextRequest(`http://localhost:3000${path}`));
}

// AS-036 je tvrdnja o pristupu adresama aplikacije; razvojne adrese slijede isto pravilo "bez prava nema stranice".
describe("AS-036 razvojne stranice u produkciji", () => {
  it.each(["/dev/sentry-test", "/dev/tema", "/dev/tema/", "/dev/%74ema", "/dev//sentry-test?x=1"])(
    "test_AS_036_production_answers_404_for_%s",
    async (path) => {
      expect((await run(path, "production")).status).toBe(404);
    },
  );
  it.each(["/dev/sentry-test", "/dev/tema"])("test_AS_036_development_still_serves_%s", async (path) => {
    expect((await run(path, "development")).status).toBe(200);
  });
  it("test_AS_036_production_does_not_hide_ordinary_pages", async () => {
    for (const path of ["/", "/prijava", "/dev-ne"]) expect((await run(path, "production")).status, path).toBe(200);
  });
});
