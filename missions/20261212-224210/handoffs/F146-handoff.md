# Handoff: F146 — Zajednički limit za zahtjev za plaćanje

## Status
COMPLETE

## Assertions covered
AS-173: PASS — live (kartica pa keš odmah → cooldown; nakon starenja 61 s dozvoljeno; konobar nezavisan), unit (oba pay dugmeta onemogućena), Playwright desktop + pixel-7 (server odbija i kad se localStorage obriše)

## Files changed
supabase/migrations/20261217160000_service_request_pay_cooldown_shared.sql
src/components/guest/service-buttons.tsx
tests/unit/AS-172-AS-173-service-cooldown-live.test.ts
tests/unit/AS-114-AS-115-service-buttons.test.tsx
tests/unit/AS-114-AS-115-service-requests-live.test.ts
tests/e2e/AS-172-AS-173-service-request-cooldown.spec.ts
tests/e2e/AS-114-AS-115-guest-service-requests.spec.ts
missions/20261212-224210/handoffs/F146-handoff.md

## Commands run
Supabase MCP apply_migration (service_request_pay_cooldown_shared) (ok)
`npx tsc --noEmit` (0)
`npx eslint src tests` (0)
`npm test` (1 flaky live boundary test AS-172 59 s under load; passes on rerun)
`npx playwright test AS-172 AS-114` with .env loaded (0, 4 passed)

## Decisions made
- Advisory lock key uses 'pay' group for both pay kinds so concurrent card+cash serialise.
- UI: startCooldown locks pay_card and pay_cash together; "Želim da platim" stays enabled so guest sees disabled options with countdown.
- Older F049 tests updated to age rows before second pay kind.

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions

## Notes for the next worker
Live migration applied via MCP (its live version timestamp differs from repo filename; function body identical).
