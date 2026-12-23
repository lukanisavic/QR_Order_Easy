import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const script = "scripts/ci-playwright-install.sh";
function run(body, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), "pwi-"));
  const fake = join(dir, "fakenpx");
  writeFileSync(fake, `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(fake, 0o755);
  return spawnSync("bash", [script, "deps", "chromium"], {
    encoding: "utf8",
    env: { ...process.env, PW_CMD: fake, PW_RETRY_SLEEP: "0", PW_ATTEMPT_TIMEOUT: "1s", ...env },
  });
}

test("hung first attempt is killed by timeout and second attempt starts", () => {
  const dir = mkdtempSync(join(tmpdir(), "pwm-"));
  const marker = join(dir, "m").replace(/\\/g, "/");
  const r = run(`if [ ! -f "${marker}" ]; then touch "${marker}"; sleep 30; fi; exit 0`);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /attempt 1 TIMED OUT/);
  assert.match(r.stdout, /attempt 2\/2/);
});

test("fails non-zero when every attempt fails", () => {
  const r = run("exit 3");
  assert.equal(r.status, 1);
  assert.match(r.stderr, /all 2 attempts failed/);
});

test("succeeds first time without retry", () => {
  const r = run("exit 0");
  assert.equal(r.status, 0);
  assert.doesNotMatch(r.stdout, /attempt 2/);
});
