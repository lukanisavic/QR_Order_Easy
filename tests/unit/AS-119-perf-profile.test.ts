// @vitest-environment node
/**
 * F198 (AS-119): čuva strogoću LCP mjerenja (tests/perf). Samo mjerenje je u tests/perf (npm run test:perf).
 */
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import perfConfig from "../../playwright.perf.config";
import { cdpNetworkConditions, clearImageCache, LCP_BUDGET_MS, SLOW_4G } from "../helpers/perf-profile";

describe("AS-119 profil LCP mjerenja", () => {
  it("test_AS_119_budget_stays_3000_ms", () => {
    expect(LCP_BUDGET_MS).toBe(3000);
  });

  it("test_AS_119_throttle_matches_lighthouse_devtools_slow_4g", () => {
    const c = cdpNetworkConditions();
    expect(c.latency).toBeGreaterThanOrEqual(562.5);
    expect(c.downloadThroughput).toBeLessThanOrEqual((1.6 * 1024 * 1024 * 0.9) / 8);
    expect(c.uploadThroughput).toBeLessThanOrEqual((750 * 1024 * 0.9) / 8);
    expect(c.offline).toBe(false);
    expect(SLOW_4G.cpuSlowdown).toBeGreaterThanOrEqual(4);
  });

  it("test_AS_119_perf_config_builds_before_it_measures", () => {
    const [server] = perfConfig.webServer as { command: string; reuseExistingServer: boolean }[];
    expect(server.command).toMatch(/^npm run build && .*next start/);
    expect(server.reuseExistingServer).toBe(false);
    expect(perfConfig.retries).toBe(0);
  });

  it("test_AS_119_local_measurement_uses_http2_like_production", () => {
    const [, proxy] = perfConfig.webServer as { command: string }[];
    expect(proxy.command).toContain("tests/perf/h2-proxy.mjs");
    expect(perfConfig.use?.baseURL).toMatch(/^https:/);
  });

  it("test_AS_119_cold_sample_clears_only_the_image_optimizer_cache", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "as119-"));
    try {
      await mkdir(path.join(root, ".next", "cache", "images", "abc"), { recursive: true });
      await writeFile(path.join(root, ".next", "cache", "images", "abc", "x.webp"), "x");
      await writeFile(path.join(root, ".next", "BUILD_ID"), "b1");
      await clearImageCache(root);
      expect(existsSync(path.join(root, ".next", "cache", "images"))).toBe(false);
      expect(await readFile(path.join(root, ".next", "BUILD_ID"), "utf8")).toBe("b1");
      await expect(clearImageCache(root)).resolves.toBeUndefined(); // bez keša ne puca
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  // F228: promjena prevoda, slika iz Storage-a ili Sentry koda u pregledniku može usporiti meni, pa pokreće mjerenje
  it.each(["messages/**", "src/lib/storage/**", "src/instrumentation-client.ts", "src/lib/sentry*.ts", "src/lib/report-failure*.ts"])(
    "test_AS_119_perf_workflow_runs_when_%s_changes",
    async (changed) => {
      const workflow = await readFile(path.resolve(import.meta.dirname, "../../.github/workflows/perf.yml"), "utf8");
      expect(workflow).toContain(`- "${changed}"`);
    },
  );
});
