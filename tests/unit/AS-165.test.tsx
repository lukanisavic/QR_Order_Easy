import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { cn } from "@/lib/utils";

const root = path.resolve(__dirname, "../..");

describe("AS-165 coverage reporting with 90% threshold (STATIC config checks: read config source, not runtime behaviour)", () => {
  it("test_AS_165_static_check_coverage_config_enforces_90_percent_lines", () => {
    const cfg = readFileSync(path.join(root, "vitest.config.mts"), "utf8");
    expect(cfg).toMatch(/lines:\s*90/);
    expect(cfg).toMatch(/functions:\s*90/);
    expect(cfg).toMatch(/branches:\s*90/);
  });

  it("test_AS_165_static_check_coverage_script_exists", () => {
    const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
    expect(pkg.scripts["test:coverage"]).toContain("--coverage");
    // F229: CI i radnici pokreću `npm test`; bez --coverage prag od 90% se ne provjerava
    expect(pkg.scripts.test).toMatch(/(^| )--coverage( |$)/);
  });

  it("test_AS_165_jsdom_and_testing_library_work", async () => {
    const { render, screen } = await import("@testing-library/react");
    render(<div>zdravo</div>);
    expect(screen.getByText("zdravo")).toBeInTheDocument();
  });

  it("test_AS_165_cn_merges_classes_and_drops_falsy", () => {
    expect(cn("a", false, "b")).toBe("a b");
    expect(cn("p-2", "p-4")).toBe("p-4");
  });
});
