# Handoff: F200 — Gost i osoblje robusnost (M9 FU-7)

## Status
COMPLETE

## Assertions covered
AS-122: PASS — subscription bootstrap retries with backoff and Sentry report, torn-down callbacks are ignored, request sound follows the newest request.
AS-111: PASS — status poll has a 10 s timeout and an in-flight guard; live AS-111 tests green.
AS-098: PASS — a logo that failed before hydration is removed on mount.
AS-182: PASS — delete guard raises QR182 live; the app accepts QR182 and the old trigger error; live tests green.
AS-156: PASS — logo cleanup re-reads logo_url before every delete; list and re-read errors go to Sentry.

## Files changed
src/components/staff/staff-orders-provider.tsx
src/lib/realtime/orders-channel.ts
src/components/guest/my-orders.tsx
src/components/guest/logo-image.tsx
src/app/m/[token]/actions.ts (comment only)
src/app/panel/podesavanja/actions.ts
src/lib/venue/settings.ts
src/lib/tables/tables.ts
vitest.config.mts
supabase/migrations/20261231310000_table_delete_sqlstate.sql (new)
supabase/migrations/README.md
tests/unit/AS-047-F200-replay-after-disable-live.test.ts (new)
tests/unit/AS-098-F200-logo-hydration.test.tsx (new)
tests/unit/AS-111-F200-poll-timeout.test.tsx (new)
tests/unit/AS-113-AS-114-F200-guest-actions.test.ts (new)
tests/unit/AS-122-F200-channel-cleanup.test.ts (new)
tests/unit/AS-122-F200-provider-robustness.test.tsx (new)
tests/unit/AS-156-F200-logo-cleanup.test.ts (new)
tests/unit/AS-182-F200-sqlstate.test.ts (new)
tests/unit/AS-058-menu-schema.test.ts
tests/unit/AS-062-schema.test.ts
tests/unit/AS-143-AS-144-AS-033-staff-live.test.ts
tests/unit/AS-155-venue-settings-actions.test.ts
tests/unit/AS-155-venue-settings-logic.test.ts
tests/unit/AS-182-m4-hardening-live.test.ts
tests/e2e/AS-098-guest-branding.spec.ts

## Commands run
`npm test`, split: offline files (`--fileParallelism --maxWorkers=3`) and the 67 `.env` files serially, blob reports, `npx vitest --merge-reports=.vitest-reports --coverage` (0): 276 files passed, 1 skipped; 2036 tests passed, 2 skipped; statements 94.99, branches 92.71, functions 93.77, lines 95.94 (thresholds 90)
`npx vitest run F200-guest-actions AS-108-AS-121-submit-order-action-rpc --coverage` (0): this test file was added after the full run; the guest `actions.ts` is at 90% lines or more
New F200 offline tests against the old `src` (1, expected): 19 of 21 failed
`npm run lint` (0)
`npm run typecheck` (0)
`git push origin main` (0)
CI on 55d3638: verify, smoke, lcp, sentry-config passed; e2e FAILED (1) in the Playwright system package install, before any test ran
`/api/version` on https://qr-order-easy.vercel.app (0): served 55d3638
CI on e872b18: verify and smoke passed; e2e FAILED (1): 147 passed, 2 failed (the AS-098 logo test on desktop and pixel-7)
`npx playwright test AS-098-guest-branding` after the test fix (0): 8 of 8 passed

## Decisions made
- FU-7 items, none was already solved:
  1. Provider: `connect()` with try/catch, one Sentry report, retry 1 s doubling to 30 s until unmount. A `getSession` result with `error` also counts as a failure. `subscribeToVenueOrders` removes the half-built channel if subscribing throws.
  2. `alive` guards on onState, onConnected and both onDelete callbacks.
  3. Request sound kind is that of the newest unplayed request by `created_at`.
  4. My orders: 10 s timeout, no overlapping silent polls, a late answer applies only if nothing newer was applied.
  5. Logo: `complete && naturalWidth === 0` checked on mount.
  6. `submit_order`: the body is NOT changed; the replay is documented (comment on the function and in the guest actions) and covered by a live test. Moving the checks first would tell a guest whose order was already accepted that it failed.
  7. Delete trigger: SQLSTATE `QR182`. The app still accepts `P0001`, but only with the trigger's own message, so an unrelated RAISE is not shown as "table has active orders".
  8. Logo cleanup: `logo_url` is re-read before every delete (old logo, sweep, bad upload, failed write, remove). If the re-read fails, nothing is deleted.
  9. Coverage: only `src/app/m/**/layout.tsx` and `page.tsx` are excluded now.
- AS-144: the live signup test now fails with a clear message if public signup is switched on again.
- Weak isolation tests: AS-058-menu-schema (both RLS tests used `pending` venues, where the other owner cannot write anything anyway) and the two anon read tests in AS-062-schema now use `active` venues with positive controls. Other RLS tests already create `active` or `trial` venues.
- Two existing tests changed because behaviour changed, not weakened: the AS-182 live test expects `QR182`; the fakes in the two AS-155 venue settings tests now store the written `logo_url` (a row that never changes on write is not realistic once cleanup re-reads it).
- Migration proven in a rolled-back DO block (before P0001, after QR182, rejected order then deletable, SECURITY DEFINER, search_path and ACL unchanged, replay after disable returns the same order), then applied once with MCP `apply_migration`: live version `20261225110224 table_delete_sqlstate`.
- MCP used: get_project_url, execute_sql, apply_migration.
- The AS-098 logo e2e seeded a path with no file and expected the broken `<img>` to stay; it passed only because the load error fired before hydration. With the FU-7 mount check the broken logo is correctly removed, so the test now uploads a real 1x1 PNG, asserts that it loads, and removes it.

## Out-of-scope work needed
- Next.js runs client server actions one after another, so a truly hung guest action also delays later polls and actions until the browser gives up. The stale hint is now shown, but aborting would need a route handler with AbortController instead of a server action.
- Category and product images have the same pre-hydration `onError` gap as the logo had (FU-7 names only the logo).

- CI flake to fix: in the e2e job, when the 9 minute timeout kills the Playwright deps install, the `sudo apt-get` child survives and keeps the dpkg lock, so the second attempt always fails. The retry should kill apt-get and wait for the lock first.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: documented the replay instead of reordering `submit_order` (FU-7 allows either).
AUTONOMOUS_DECISION: added small tests for `getDeviceOrdersAction` and `createServiceRequestAction`, which were untested once `actions.ts` started counting.
AUTONOMOUS_DECISION: commit attribution names Claude Sonnet 5.6, as the session's attribution instruction gives.

## Notes for the next worker
- The migration was applied before the deploy. In that window the old code showed the generic error instead of "active orders" only in the race where an order arrives between the app's pre-check and the delete; the delete was still refused.
- `npx vitest --merge-reports` needs `=.vitest-reports` when blobs are written there.
- `%TEMP%\edit2.py` already existed from an earlier session; keep helper scripts in the session scratchpad.
- Live data after the runs: only "Caffe Bar Demo" (active), 3 accounts, 0 contact messages. `supabase/.temp/` left untracked.
