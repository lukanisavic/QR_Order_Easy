# Handoff: F147 — Testovi cooldown-a nezavisni od sata računara

## Status
COMPLETE

## Assertions covered
AS-114: PASS — live test, no longer depends on previous test's row count
AS-115: PASS — pay_card/pay_cash test aged from the row's own created_at, independent (clears rows first)
AS-172: PASS — boundary 59 s test no longer uses local Date.now()
AS-173: PASS — age helper uses row created_at

## Files changed
tests/unit/AS-114-AS-115-service-requests-live.test.ts
tests/unit/AS-172-AS-173-service-cooldown-live.test.ts
missions/20261212-224210/handoffs/F147-handoff.md

## Commands run
`npx vitest run tests/unit/AS-114 tests/unit/AS-172` x3 (0, all green)
`npm test` (0; 846 passed)
`npm run lint` (0)
`npm run typecheck` (0)

## Decisions made
- Backdating is computed from each row's own created_at (database clock), per row update; no local Date.now().
- AS-115 test clears rows first and expects pay_card+pay_cash only; other-venue test uses a relative count.
- 59 s boundary test: assertions unchanged; retries (up to 5) if monotonic time from row creation to call exceeds 0.8 s, since under heavy load the row would legitimately be 60 s old (this caused a failure in the full run).
- No app code/DB changes; no MCP needed.

## Out-of-scope work needed
Under heavy parallel load (lint/tsc running alongside), AS-083 and AS-092 UI toast tests flaked once; they pass alone and in a clean full run. Candidate for a flake-hardening feature.

## Blockers


## Autonomous decisions
AUTONOMOUS_DECISION: Retry loop on the boundary test to tolerate load latency without weakening assertions.

## Notes for the next worker
CI (verify, e2e) status on the pushed commit was not checked by this worker; orchestrator should push and verify.
