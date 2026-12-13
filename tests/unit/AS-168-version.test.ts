// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/version/route";

afterEach(() => vi.unstubAllEnvs());

describe("AS-168 objava izlaže SHA commita", () => {
  it("test_AS_168_version_route_returns_build_sha", async () => {
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "abc123");
    const res = GET();
    expect(await res.json()).toEqual({ sha: "abc123" });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("test_AS_168_version_route_returns_null_sha_locally", async () => {
    delete process.env.VERCEL_GIT_COMMIT_SHA;
    expect(await GET().json()).toEqual({ sha: null });
  });
});
