import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import ts from "typescript";

const root = path.resolve(import.meta.dirname, "../..");

function run(cmd: string) {
  try {
    execSync(cmd, { cwd: root, stdio: "pipe", encoding: "utf8" });
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string };
    throw new Error(`${cmd} failed
${err.stdout ?? ""}
${err.stderr ?? ""}`);
  }
}

// AS-169: Build, lint i provjera tipova prolaze bez grešaka.
describe("AS-169 typecheck and lint pass without errors", () => {
  it("test_AS_169_typecheck_passes", () => {
    expect(() => run("npm run typecheck")).not.toThrow();
  }, 120_000);

  it("test_AS_169_lint_passes", () => {
    expect(() => run("npm run lint")).not.toThrow();
  }, 120_000);

  it("test_AS_169_build_passes", () => {
    expect(() => run("npm run build")).not.toThrow();
  }, 600_000);

  it("test_AS_169_strict_mode_and_scripts_present", () => {
    const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
    for (const s of ["dev", "build", "start", "lint", "typecheck", "test", "test:e2e"]) {
      expect(pkg.scripts[s]).toBeTruthy();
    }
    const cfg = ts.readConfigFile(path.join(root, "tsconfig.json"), ts.sys.readFile);
    expect(cfg.error).toBeUndefined();
    expect(cfg.config.compilerOptions.strict).toBe(true);
  });
});
