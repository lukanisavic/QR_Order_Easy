// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { waitForSha } from "../../scripts/wait-for-deploy.mjs";

const res = (sha: string, ok = true) => ({ ok, status: ok ? 200 : 503, json: async () => ({ sha }) });
const run = (fetchImpl: unknown, timeoutMs = 100) => {
  let clock = 0;
  return waitForSha({
    site: "https://x.test/",
    sha: "new",
    timeoutMs,
    intervalMs: 10,
    fetchImpl: fetchImpl as typeof fetch,
    sleep: async (ms: number) => void (clock += ms),
    now: () => clock,
    log: () => {},
  });
};

describe("AS-168 provjera da je push na main stvarno objavljen", () => {
  it("test_AS_168_wait_succeeds_only_once_production_serves_the_pushed_commit", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(res("old"))
      .mockRejectedValueOnce(new Error("mreža"))
      .mockResolvedValueOnce(res("x", false))
      .mockResolvedValue(res("new"));
    expect(await run(f)).toBe(true);
    expect(f).toHaveBeenCalledTimes(4);
    expect(f.mock.calls[0][0]).toBe("https://x.test/api/version");
  });
  it("test_AS_168_wait_fails_when_the_commit_never_gets_deployed", async () => {
    expect(await run(vi.fn().mockResolvedValue(res("old")))).toBe(false);
  });
  it("test_AS_168_wait_refuses_to_run_without_expected_commit", async () => {
    await expect(waitForSha({ site: "https://x.test", sha: "" })).rejects.toThrow();
  });
  it("test_AS_168_deploy_smoke_runs_on_push_to_main_and_checks_the_pushed_sha", () => {
    const yml = readFileSync(".github/workflows/deploy-smoke.yml", "utf8").replace(/\r\n/g, "\n");
    expect(yml).toMatch(/\non:\n {2}push:\n {4}branches: \[main\]/);
    expect(yml).not.toContain("deployment_status");
    expect(yml).toContain("EXPECTED_SHA: ${{ github.sha }}");
    expect(yml).toContain("node scripts/wait-for-deploy.mjs");
    expect(yml).toContain("https://qr-order-easy.vercel.app");
    // glavni posao ne zavisi od tajni
    const smoke = yml.slice(yml.indexOf("\n  smoke:"), yml.indexOf("\n  sentry-config:"));
    expect(smoke).not.toContain("secrets.");
  });
});
