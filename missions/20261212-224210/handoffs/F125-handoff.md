# Handoff: F125 — Strogi testovi upisa za neaktivan lokal

## Status
COMPLETE

## Assertions covered
AS-029: PASS — pending test is strict (42501-only), positive control on active venue, mutation-proven in CI
AS-039: PASS — disabled test, same matrix; profiles_select mutation also kills it
AS-045: PASS — rejected test, same matrix

## Files changed
tests/unit/AS-029-rls-venue-status.test.ts
scripts/ci-rls-mutation.sh
scripts/ci-vitest-verdict.mjs

## Commands run
`npx vitest run tests/unit/AS-029-rls-venue-status.test.ts` against hosted DB (0, 6 passed)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0, coverage 97.6% statements)
`npm run build` (0 inside CI; local rerun hit a build lock caused by the overlapping npm test run)
git push; GitHub Actions run 49114158070 on HEAD 95bff7b: verify success, e2e success (checked via API)
First CI run 49113872502 failed only on the order_items mutation (fixed in 95bff7b).

## Decisions made
- Strict helpers: insert (no RETURNING) is denied only with 42501; update/delete only with 42501 or no error and 0 rows. Any other error (23505, FK, trigger) fails the test.
- The admin-seeded order is 36h old (a different order_day), so a mutated orders_insert really inserts instead of colliding on 23505.
- Trigger-blocked probes replaced: owner orders.update({status}), staff products.update({is_unavailable}).
- One shared `probes` list drives both the non-live matrix and the new positive control (every probe succeeds on an active venue with a fresh seed set), so a broken probe cannot pass silently.
- profiles.update(staff row) taken out of the venue_is_live matrix (profiles_update only allows the own row, so it is not a venue_is_live check). It is asserted separately as always denied.
- ci-rls-mutation.sh: restore is generated at start from pg_policies of the fresh local stack (exact definitions), and a md5 of all public policy definitions is compared at the end. Still refuses non-local DB_URL; mutations only on the CI local stack, never the live DB.
- A mutation counts as caught only if the test fails with an AssertionError whose message contains the mutated probe label (scripts/ci-vitest-verdict.mjs); hook/network errors give OTHER. Old run() also no longer counts hook/network errors as kills.
- order_items_insert: mutating only venue_is_live has no effect (exists() reads orders under orders_select, which needs venue_is_live), and mutating orders_select trips the earlier read check. So the whole rule is mutated (venue_is_live and the exists() condition both removed). Documented in the script.
- No MCP tools used (no live schema change; policies read from migration files).

## Mutation results (CI run 49114158070, verify job; each: pending, rejected, disabled tests all fail on the stated probe, then pass after restore)
- categories_insert -> test_AS_029/045/039_owner_and_staff_of_{pending,rejected,disabled}_venue... failed on `categories.insert`
- tables_insert -> failed on `tables.insert`
- products_insert -> failed on `products.insert`
- orders_insert -> failed on `orders.insert`
- service_requests_insert -> failed on `service_requests.insert`
- order_items_insert (whole rule) -> failed on `order_items.insert`
- venues_update -> failed on `venues.update`
- profiles_select -> failed on `profiles`
- Final check: policy definitions identical to the start. Earlier AS-058 mutations still pass.

## Out-of-scope work needed
- FU-3 from M2-scrutiny (orders_before_insert must not depend on caller RLS) stays for F047.
- update/delete policies of single tables are not individually mutation-proven (the SELECT policy masks them; the scrutiny review agreed this has no behavioural effect).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: mutated the whole order_items_insert rule (not just venue_is_live) because the single-term mutation is behaviourally a no-op.

## Notes for the next worker
- Docker is not available on this Windows machine, so the mutation script can only be exercised in CI; fetch job logs via the Actions API to see per-mutation output.
- Positive control uses seed(1) rows (table numbers 11/12, insert number 19); main matrix uses seed(0).
