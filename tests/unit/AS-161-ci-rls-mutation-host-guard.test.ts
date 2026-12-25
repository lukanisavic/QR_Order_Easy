import { describe, it, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// AS-057 / AS-060: mutacijska skripta smije raditi samo na lokalnom steku (host tacno 127.0.0.1/localhost).
function runWith(dbUrl: string) {
  const dir = mkdtempSync(join(tmpdir(), "rlsm-"));
  writeFileSync(join(dir, "supabase.env"), `DB_URL="${dbUrl}"\n`);
  return spawnSync("bash", ["scripts/ci-rls-mutation.sh"], {
    encoding: "utf8",
    env: { ...process.env, RUNNER_TEMP: dir.replace(/\\/g, "/") },
    timeout: 20000,
  });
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
  });

  it("test_AS_057_accepts_local_host_past_guard", () => {
    const r = runWith("postgresql://postgres:x@127.0.0.1:1/postgres");
    expect(r.stdout).not.toContain("Odbijeno");
  });
});
