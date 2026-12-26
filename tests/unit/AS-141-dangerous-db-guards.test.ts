// @vitest-environment node
// F225: čišćenje porudžbina briše u SVIM lokalima, pa njegov test ne smije na udaljenu bazu, a u CI-ju ne smije biti preskočen.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isTestVenue } from "../../scripts/test-data-rules.mjs";
import { dangerousTestAllowed, localDbUrl } from "../helpers/local-stack";

const REMOTE = "https://abcdefgh.supabase.co";
const LOCAL = "http://127.0.0.1:54321";
const PERMIT = "E2E_ALLOW_LIVE_RETENTION";

// Pravi AS-141 fajl u zasebnom procesu, sa nepostojećom "udaljenom" bazom (ni pokvarena zaštita ne može ništa obrisati).
function runRetentionFile(extra: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "f225-"));
  const report = join(dir, "r.json");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: "https://remote.example.invalid",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fake",
    SUPABASE_SECRET_KEY: "fake",
  };
  for (const k of ["CI", "CI_REAL_DB", "REQUIRE_LIVE", PERMIT]) delete env[k];
  try {
    const r = spawnSync(
      process.execPath,
      ["node_modules/vitest/vitest.mjs", "run", "--coverage.enabled=false", "--reporter=json", `--outputFile=${report}`, "tests/unit/AS-141-retention-live.test.ts", "-t", "older_than|counted_before|application_roles"],
      { env: { ...env, ...extra }, encoding: "utf8", timeout: 90_000 },
    );
    const json = JSON.parse(readFileSync(report, "utf8")) as { testResults: { message: string; assertionResults: { status: string }[] }[] };
    return { code: r.status, statuses: json.testResults.flatMap((s) => s.assertionResults.map((a) => a.status)), message: json.testResults.map((s) => s.message).join("\n") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("zaštita opasnih testova baze", () => {
  it("test_AS_141_retention_test_runs_nothing_against_a_remote_database", () => {
    const r = runRetentionFile({});
    expect(r.code).toBe(0);
    expect(r.statuses.length).toBeGreaterThan(0);
    expect(r.statuses.filter((s) => s !== "skipped" && s !== "pending")).toEqual([]);
  }, 120_000);

  it("test_AS_141_retention_test_fails_in_ci_instead_of_being_skipped", () => {
    const r = runRetentionFile({ CI: "1" });
    expect(r.code).not.toBe(0);
    expect(r.message).toContain("lokalnom Supabase steku");
  }, 120_000);

  it("test_AS_141_remote_database_needs_explicit_permission", () => {
    expect(dangerousTestAllowed({ NEXT_PUBLIC_SUPABASE_URL: LOCAL }, PERMIT)).toBe(true);
    expect(dangerousTestAllowed({ NEXT_PUBLIC_SUPABASE_URL: REMOTE }, PERMIT)).toBe(false);
    expect(dangerousTestAllowed({ NEXT_PUBLIC_SUPABASE_URL: REMOTE, [PERMIT]: "0" }, PERMIT)).toBe(false);
    expect(dangerousTestAllowed({ NEXT_PUBLIC_SUPABASE_URL: REMOTE, [PERMIT]: "1" }, PERMIT)).toBe(true);
    expect(dangerousTestAllowed({ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1.evil.com" }, PERMIT)).toBe(false);
    expect(dangerousTestAllowed({}, PERMIT)).toBe(false);
    // bez imena dozvole (orphan test) udaljena baza se ne može otključati
    expect(dangerousTestAllowed({ NEXT_PUBLIC_SUPABASE_URL: REMOTE, [PERMIT]: "1" })).toBe(false);
  });

  it("test_AS_060_direct_database_connection_is_only_ever_local", () => {
    const local = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
    expect(localDbUrl({ SUPABASE_DB_URL: local })).toBe(local);
    for (const bad of ["postgresql://u:p@db.abcdefgh.supabase.co:5432/postgres", `${local}?host=db.example.com`, "postgresql://u:p@evil@127.0.0.1/postgres", ""]) {
      expect(localDbUrl({ SUPABASE_DB_URL: bad })).toBeNull();
      expect(() => localDbUrl({ SUPABASE_DB_URL: bad, CI: "1" })).toThrow();
    }
  });

  it("test_AS_141_cleanup_tools_recognise_leftover_venues_of_token_and_reorder_live_tests", () => {
    const sfx = "lzabc12abc01"; // oblik uniqueSuffix() sa oznakom pokretanja "abc"
    for (const file of ["AS-086-table-token-immutable-live.test.ts", "AS-066-reorder-rpc-live.test.ts"]) {
      const src = readFileSync(join("tests/unit", file), "utf8");
      const tpl = /from\("venues"\)\.insert\(\{ name: `([^`]+)`/.exec(src)?.[1];
      expect(tpl, file).toBeDefined();
      const name = tpl!.replace("${suffix}", sfx).replace("${tag}", "a");
      expect(isTestVenue({ id: "v", name }, [], "abc"), name).toBe(true);
    }
  });
});
