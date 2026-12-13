# Handoff: F035 — Stabilan token i QR adresa stola

## Status
PARTIAL

## Assertions covered
AS-085: PASS — unit (token 22 base62, unique, per-row) + e2e (3 tables, unique tokens, QR URL ends /m/<token>)
AS-086: PASS — e2e: rename + product price change, tokens/URLs identical after reload; unit: same QR image for different names
AS-096: PASS — qrcode lib renders data: SVG locally; unit asserts no fetch; e2e asserts no external requests (Sentry excluded)

## Files changed
src/lib/qr/token.ts
src/lib/qr/qr.ts
src/components/panel/table-qr.tsx
src/components/panel/tables-manager.tsx
src/components/panel/tables-section.tsx
src/lib/tables/tables.ts
messages/sr.json
messages/en.json
package.json
package-lock.json
tests/unit/AS-085-table-qr.test.tsx
tests/e2e/AS-085.spec.ts
tests/unit/AS-082-tables-action.test.ts
tests/unit/AS-082-tables-logic.test.ts
tests/unit/AS-082-tables-ui.test.tsx

## Commands run
`npx tsc --noEmit` (0)
`npx eslint src tests` (0)
`npx playwright test tests/e2e/AS-085.spec.ts` (0, desktop + pixel-7)
`npm test` (see Notes; CI result pending)

## Decisions made
- Token generated in app (addTables) as 22-char base62 via crypto.getRandomValues with rejection sampling; DB default (64 hex) remains for rows inserted without a token. No migration needed (column exists, unique, >=22 chars; rename only updates name).
- QR drawn client-side in TableQr via qrcode toString svg (level M), shown per table row with its URL; URL = NEXT_PUBLIC_SITE_URL/m/<token>.
- Existing F034 tests updated for the new token field.
- No Supabase MCP used (no schema change).

## Out-of-scope work needed
- Route /m/<token> (guest) belongs to later features. QR print/download not in scope.

## Blockers
CI result not yet confirmed at time of writing; orchestrator should verify GitHub Actions on HEAD.
SUGGESTED FOLLOWUP: Poll the GitHub Actions run for the F035 commit and confirm verify and e2e jobs pass.

## Autonomous decisions
AUTONOMOUS_DECISION: Excluded sentry.io from the "no external request" e2e check since it is the app's own monitoring, not a QR service.

## Notes for the next worker
Manual check: sign in as owner, open /panel/stolovi, add 3 tables, see QR + /m/<token> link per row; rename one, reload, link unchanged.
