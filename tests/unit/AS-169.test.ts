import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";

// AS-169: Build, lint i provjera tipova prolaze bez grešaka.
describe("AS-169 typecheck and lint pass without errors", () => {
  it("test_AS_169_typecheck_passes", () => {
    expect(() => execSync("npm run typecheck", { stdio: "pipe" })).not.toThrow();
  }, 120_000);

  it("test_AS_169_lint_passes", () => {
    expect(() => execSync("npm run lint", { stdio: "pipe" })).not.toThrow();
  }, 120_000);

  it("test_AS_169_strict_mode_and_scripts_present", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    for (const s of ["dev", "build", "start", "lint", "typecheck", "test", "test:e2e"]) {
      expect(pkg.scripts[s]).toBeTruthy();
    }
    expect(readFileSync("tsconfig.json", "utf8")).toMatch(/"strict":\s*true/);
  });
});
