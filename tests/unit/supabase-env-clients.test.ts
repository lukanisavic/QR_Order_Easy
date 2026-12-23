import { afterEach, describe, expect, it, vi } from "vitest";
import { getPublicSupabaseEnv, getSecretKey, requireEnv } from "@/lib/supabase/env";

const cookieSet = vi.fn();
let cookieSetThrows = false;
const setAllCapture: { fn?: (l: { name: string; value: string; options?: object }[]) => void } = {};
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_u: string, _k: string, o: { cookies: { setAll: typeof setAllCapture.fn } }) => {
    setAllCapture.fn = o.cookies.setAll;
    return { auth: { getClaims: vi.fn() } };
  },
  createBrowserClient: (u: string, k: string) => ({ kind: "browser", u, k }),
}));
vi.mock("server-only", () => ({}));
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
  vi.resetAllMocks();
});

describe("Supabase env i klijenti", () => {
  it("test_supabase_missing_env_error_names_variable_not_value", () => {
    expect(() => requireEnv("SUPABASE_SECRET_KEY", undefined)).toThrow("SUPABASE_SECRET_KEY");
    expect(() => requireEnv("SUPABASE_SECRET_KEY", "  ")).toThrow(/Nedostaje/);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(() => getPublicSupabaseEnv()).toThrow("NEXT_PUBLIC_SUPABASE_URL");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    expect(() => getSecretKey()).toThrow("SUPABASE_SECRET_KEY");
  });

  it("test_supabase_browser_server_admin_clients_are_created", async () => {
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
});
