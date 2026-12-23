// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/version/route";

vi.mock("next/server", () => ({ connection: async () => {} }));

afterEach(() => vi.unstubAllEnvs());

describe("AS-168 objava izlaže SHA commita", () => {
  it("test_AS_168_version_route_returns_build_sha", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "abc123");
    const res = await GET();
    expect(await res.json()).toEqual({ sha: "abc123" });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("cdn-cache-control")).toBe("no-store");
  });

  it("test_AS_168_version_route_is_dynamic_not_prerendered", async () => {
    // Pod Cache Components ruta bez čitanja zahtjeva postaje statična; connection() je mora učiniti dinamičnom.
    const src = await import("node:fs").then((fs) => fs.readFileSync("src/app/api/version/route.ts", "utf8"));
    expect(src).toMatch(/await connection\(\)/);
  });

  it("test_AS_168_version_route_returns_null_sha_locally", async () => {
    delete process.env.VERCEL_GIT_COMMIT_SHA;
    expect(await (await GET()).json()).toEqual({ sha: null });
  });
});
