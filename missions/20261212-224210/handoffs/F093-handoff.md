# Handoff: F093 — Ponovni poziv konobara/plaćanja tek nakon 1 minute

## Status
COMPLETE

## Assertions covered
AS-172: PASS — živi test (blokirano <60 s, granica 59 s, dozvoljeno nakon 61 s, zaštita od konkurentnih poziva = 1 red) + UI test (dugme onemogućeno s odbrojavanjem "Konobar je pozvan ✓ (1:00)") + Playwright
AS-173: PASS — pay_card/pay_cash ponavljanje blokirano 60 s, dozvoljeno nakon; UI dugmad "Poslato ✓ (m:ss)"

## Files changed
supabase/migrations/20261217150000_service_request_cooldown.sql
src/lib/guest/service.ts
src/components/guest/service-buttons.tsx
messages/sr.json
messages/en.json
tests/unit/AS-172-AS-173-service-cooldown-live.test.ts
tests/unit/AS-114-AS-115-service-buttons.test.tsx
tests/e2e/AS-172-AS-173-service-request-cooldown.spec.ts
missions/20261212-224210/handoffs/evidence/F093-cooldown-*.png

## Commands run
Supabase MCP apply_migration service_request_cooldown (ok)
`npx vitest run` AS-114/115 + AS-172/173 (0)
`npx playwright test tests/e2e/AS-172 tests/e2e/AS-114` with .env exported (0, 4 passed)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (full: 842 passed; 1 flaky live AS-173 test under load, passes 3/3 in isolation; AS-169 lint test failed only before the lint fix, passes now)

## Decisions made
- Cooldown is per (table, device_token, kind) on the server; waiter and each pay kind independent (keeps F049 flow card then cash working).
- RPC returns {ok:false,error:'cooldown',retry_after:s}; advisory xact lock prevents concurrent duplicates. All F049 checks/grants kept; validation errors take precedence over cooldown.
- UI keeps end time in localStorage per table+kind so reload keeps the countdown; server is the source of truth (client bypass is rejected, covered in e2e).
- Migration applied live via MCP and committed as 20261217150000 (sorts after all existing).

## Out-of-scope work needed
None.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: per-kind cooldown (not shared across pay_card/pay_cash) to keep the existing F049 e2e flow valid.

## Notes for the next worker
Manual: 1) open /m/<token>, tap "Pozovi konobara"; 2) button turns "Konobar je pozvan ✓ (1:00)" and is disabled; 3) reload, still disabled; after 60 s it re-enables. Screenshots in handoffs/evidence/F093-cooldown-*.png. Playwright needs SUPABASE_SECRET_KEY exported in env to not skip.
