#!/usr/bin/env bash
# Usage: ci-playwright-install.sh <install|deps> <browser...>
# Runs the Playwright install with a hard per-attempt timeout (coreutils
# timeout kills the whole process group, so a hung apt really dies) and retries.
# The install runs as root UNDER the timeout: Playwright then calls apt-get directly (no nested sudo), so a
# timeout really kills apt and releases the dpkg lock. Before each step it waits for that lock.
# Env overrides (used by tests): PW_ATTEMPTS (2), PW_ATTEMPT_TIMEOUT (9m), PW_RETRY_SLEEP (15), PW_CMD (npx), PW_APT_UPDATE (apt update command, empty disables),
# PW_SUDO (sudo, empty disables), PW_LOCK_CHECK (succeeds while the lock is held, empty disables), PW_LOCK_WAIT (60 s), PW_LOCK_STEP (5 s).
set -u
mode="${1:?mode install|deps}"; shift
case "$mode" in
  install) args=(playwright install --with-deps "$@") ;;
  deps) args=(playwright install-deps "$@") ;;
  *) echo "unknown mode $mode" >&2; exit 2 ;;
esac
attempts="${PW_ATTEMPTS:-2}"
per="${PW_ATTEMPT_TIMEOUT:-9m}"
pause="${PW_RETRY_SLEEP:-15}"
cmd="${PW_CMD:-npx}"
default_sudo=""
if [ "$(id -u)" != 0 ] && command -v sudo >/dev/null 2>&1; then default_sudo=sudo; fi
sudo_cmd="${PW_SUDO-$default_sudo}"
lock_check="${PW_LOCK_CHECK-$sudo_cmd fuser /var/lib/dpkg/lock-frontend /var/lib/dpkg/lock /var/lib/apt/lists/lock}"
lock_wait="${PW_LOCK_WAIT:-60}"
lock_step="${PW_LOCK_STEP:-5}"
wait_for_dpkg_lock() {
  [ -n "$lock_check" ] || return 0
  local waited=0
  while $lock_check >/dev/null 2>&1; do
    if [ "$waited" -ge "$lock_wait" ]; then echo "playwright ${mode}: dpkg lock still held after ${waited}s, continuing"; return 0; fi
    echo "playwright ${mode}: waiting for the dpkg lock (${waited}s)"
    sleep "$lock_step"
    waited=$((waited + lock_step))
  done
}
# Refresh apt indexes first (stale runner indexes make install-deps fail with 404/hang).
# Best-effort: a failed or slow update must not fail the job. PW_APT_UPDATE="" disables (tests).
apt_update="${PW_APT_UPDATE-apt-get update -o Acquire::Retries=3}"
if [ -n "$apt_update" ]; then
  wait_for_dpkg_lock
  echo "playwright ${mode}: refreshing apt indexes"
  $sudo_cmd timeout -k 10s 3m $apt_update || echo "playwright ${mode}: apt update failed or timed out, continuing"
fi
for i in $(seq 1 "$attempts"); do
  echo "playwright ${mode}: attempt $i/$attempts (timeout $per)"
  wait_for_dpkg_lock
  # root npm cache/logs stay out of the runner's ~/.npm
  $sudo_cmd timeout -k 30s "$per" env "PATH=$PATH" "HOME=$HOME" "npm_config_cache=${RUNNER_TEMP:-/tmp}/npm-pw-cache" "$cmd" "${args[@]}"
  rc=$?
  # browsers downloaded as root must stay usable (and cacheable) for the runner user
  if [ -n "$sudo_cmd" ] && [ -d "$HOME/.cache/ms-playwright" ]; then $sudo_cmd chown -R "$(id -u):$(id -g)" "$HOME/.cache/ms-playwright" || true; fi
  if [ "$rc" -eq 0 ]; then exit 0; fi
  if [ "$rc" -eq 124 ] || [ "$rc" -eq 137 ]; then
    echo "playwright ${mode}: attempt $i TIMED OUT after $per, killed"
  else
    echo "playwright ${mode}: attempt $i failed (exit $rc)"
  fi
  [ "$i" -lt "$attempts" ] && sleep "$pause"
done
echo "playwright ${mode}: all $attempts attempts failed" >&2
exit 1
