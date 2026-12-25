import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

// AS-057 / AS-060: mutacijska skripta smije raditi samo na lokalnom steku (host tacno 127.0.0.1/localhost).
// F208: psql i npx su zamijenjeni funkcijama koje samo zapisu poziv, radni folder je prazan (nema .env), a kljucevi
// su lazni, pa ni pokvarena zastita ne moze doci do produkcije.
const script = resolve("scripts/ci-rls-mutation.sh").replace(/\\/g, "/");
const LOCAL_DB = "postgresql://postgres:x@127.0.0.1:1/postgres";
const LOCAL_API = "http://127.0.0.1:54321";

function runWith(dbUrl: string, apiUrl: string | null = LOCAL_API) {
  const dir = mkdtempSync(join(tmpdir(), "rlsm-")).replace(/\\/g, "/");
  writeFileSync(join(dir, "supabase.env"), `DB_URL="${dbUrl}"\n`);
  writeFileSync(join(dir, "stubs.sh"), `psql() { echo psql >> "${dir}/calls"; return 1; }\nnpx() { echo npx >> "${dir}/calls"; return 1; }\n`);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    RUNNER_TEMP: dir,
    BASH_ENV: `${dir}/stubs.sh`,
    NEXT_PUBLIC_SUPABASE_URL: apiUrl ?? undefined,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fake",
    SUPABASE_SECRET_KEY: "fake",
    SUPABASE_ACCESS_TOKEN: "fake",
  };
  if (apiUrl === null) delete env.NEXT_PUBLIC_SUPABASE_URL;
  const r = spawnSync("bash", [script], { encoding: "utf8", cwd: dir, env, timeout: 20000 });
  const calls = existsSync(join(dir, "calls")) ? readFileSync(join(dir, "calls"), "utf8") : "";
  return { status: r.status, stdout: r.stdout, calls };
}

describe("ci-rls-mutation host guard", () => {
  it.each([
    "postgresql://postgres:x@127.0.0.1.evil.com:5432/postgres",
    "postgresql://postgres:x@db.example.com:5432/localhost",
    "postgresql://127.0.0.1:x@evil.com:5432/postgres",
    "postgresql://postgres:x@notlocalhost:5432/postgres",
    "postgresql://postgres:x@127.0.0.1:5432/postgres?host=db.example.com",
    "postgresql://postgres:x@localhost:5432/postgres?hostaddr=203.0.113.7",
    "postgresql://postgres:x@127.0.0.1:5432/postgres?service=production",
    "postgresql://postgres:x@127.0.0.1:5432/postgres?sslmode=disable&ho%73t=db.example.com",
    "postgresql://postgres:x@db.example.com:5432@127.0.0.1/postgres",
  ])("test_AS_057_AS_060_refuses_non_local_host %s", (u) => {
    const r = runWith(u);
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("Odbijeno");
    expect(r.calls).toBe("");
  });

  it.each([
    ["unset (would be read from .env)", null],
    ["empty", ""],
    ["hosted project", "https://fakeref.supabase.co"],
    ["look-alike host", "http://127.0.0.1.evil.com:54321"],
    ["local address as user info", "http://127.0.0.1@evil.com"],
    ["not a URL", "localhost:54321"],
  ])("test_AS_057_refuses_when_the_api_url_of_the_tests_is_%s", (_name, api) => {
    const x = runWith(LOCAL_DB, api);
    expect(x.status).toBe(1);
    expect(x.stdout).toContain("Odbijeno: NEXT_PUBLIC_SUPABASE_URL");
    expect(x.calls).toBe("");
  });

  it.each([LOCAL_API, "http://localhost:54321"])("test_AS_057_accepts_local_hosts_past_guard %s", (api) => {
    const r = runWith(LOCAL_DB, api);
    expect(r.stdout).not.toContain("Odbijeno");
    expect(r.calls).toContain("psql");
  });
});
