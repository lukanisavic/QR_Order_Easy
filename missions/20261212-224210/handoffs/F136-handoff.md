# Handoff: F136 — Nepromjenjiv token stola i obavezan SITE_URL

## Status
COMPLETE

## Assertions covered
AS-086: PASS — live test: owner UPDATE of tables.token rejected (42501), rename/toggle keep token, service role may change it
AS-085: PASS — live test: DB default token is 22-char base62 and unique; app generator unchanged; old 64-hex rows untouched
AS-096: PASS — test rasterizes the on-screen QR SVG, decodes with jsQR to absolute https URL + token; missing/relative SITE_URL throws

## Files changed
supabase/migrations/20261213230927_table_token_immutable.sql
next.config.ts
src/lib/qr/token.ts
tests/setup.ts
tests/unit/AS-086-table-token-immutable-live.test.ts
tests/unit/AS-096-screen-qr-decode.test.tsx
missions/20261212-224210/handoffs/F136-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npx vitest run` (full: 658 pass, 1 timeout in AS-058 live test under load; rerun alone with AS-086/AS-096: 10/10 pass)
MCP: list_migrations, execute_sql (verified live trigger tables_token_guard_trg and default private.new_table_token())

## Decisions made
- Migration was already applied live as version 20261213230927; renamed repo file from 20261214100000 to match to avoid migration-history drift.
- Trigger blocks token change for any caller with auth.uid() not null; service role/direct connection allowed.
- next.config.ts throws at build/start if NEXT_PUBLIC_SITE_URL is not absolute http(s); tests/setup.ts supplies a default.
- ci-rls-mutation.sh left unchanged (token is not a policy; trigger-based). CI workflow already sets NEXT_PUBLIC_SITE_URL.

## Out-of-scope work needed
- AS-058 live test has a 30s timeout flake under full-suite load; consider raising its timeout.
- `next build` and local e2e not run by me; CI covers build with SITE_URL set. Vercel env must have NEXT_PUBLIC_SITE_URL or build now fails by design.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: renamed migration file to the live version number rather than re-applying.

## Notes for the next worker
Reviewed the interrupted worker's work; all kept as correct. supabase/.temp/ not committed.
