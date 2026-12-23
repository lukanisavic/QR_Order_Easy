#!/usr/bin/env bash
# Usage: ci-playwright-install.sh <install|deps> <browser...>
# Runs the Playwright install with a hard per-attempt timeout (coreutils
# timeout kills the whole process group, so a hung apt really dies) and retries.
# Env overrides (used by tests): PW_ATTEMPTS (2), PW_ATTEMPT_TIMEOUT (9m), PW_RETRY_SLEEP (15), PW_CMD (npx).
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
for i in $(seq 1 "$attempts"); do
  echo "playwright ${mode}: attempt $i/$attempts (timeout $per)"
  timeout -k 30s "$per" "$cmd" "${args[@]}"
  rc=$?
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
