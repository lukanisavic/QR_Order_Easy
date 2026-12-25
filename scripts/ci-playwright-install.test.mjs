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
    env: { ...process.env, PW_CMD: fake, PW_RETRY_SLEEP: "0", PW_APT_UPDATE: "", PW_SUDO: "", PW_LOCK_CHECK: "", PW_ATTEMPT_TIMEOUT: "1s", ...env },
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

test("AS-020 apt update runs before install and its failure does not fail the job", () => {
  const r = run("exit 0", { PW_APT_UPDATE: "false" });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /refreshing apt indexes/);
  assert.match(r.stdout, /apt update failed or timed out, continuing/);
  assert.ok(r.stdout.indexOf("refreshing apt") < r.stdout.indexOf("attempt 1/2"));
});

function tool(name, body) {
  const dir = mkdtempSync(join(tmpdir(), "pwt-"));
  const file = join(dir, name).replace(/\\/g, "/");
  writeFileSync(file, `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(file, 0o755);
  return file;
}

test("test_AS_057_timeout_and_install_run_under_sudo_so_a_hung_apt_can_be_killed", () => {
  const sudo = tool("fakesudo", 'echo "SUDO $1 $2 $3 $4"; [ "$1" = timeout ] && exec "$@"; exit 0');
  const r = run("echo INSTALL-RAN; exit 0", { PW_SUDO: sudo });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /SUDO timeout -k 30s 1s/);
  assert.match(r.stdout, /INSTALL-RAN/);
});

test("test_AS_057_waits_until_the_dpkg_lock_is_released_before_installing", () => {
  const count = tool("count", "");
  const lock = tool("fakelock", `echo x >> "${count}.n"; [ "$(wc -l < "${count}.n")" -le 2 ]`);
  const r = run("echo INSTALL-RAN; exit 0", { PW_LOCK_CHECK: lock, PW_LOCK_STEP: "0" });
  assert.equal(r.status, 0);
  assert.equal(r.stdout.match(/waiting for the dpkg lock/g)?.length, 2);
  assert.ok(r.stdout.lastIndexOf("waiting for the dpkg lock") < r.stdout.indexOf("INSTALL-RAN"));
});

test("test_AS_057_a_lock_that_is_never_released_does_not_block_forever", () => {
  const r = run("exit 0", { PW_LOCK_CHECK: "true", PW_LOCK_WAIT: "2", PW_LOCK_STEP: "1" });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /still held after 2s, continuing/);
});
