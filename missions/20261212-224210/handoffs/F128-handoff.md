# Handoff: F128 — Dokaz da lokal radi poslije ponovnog uključivanja

## Status
COMPLETE

## Assertions covered
AS-048: PASS — new e2e tests/e2e/AS-048.spec.ts (desktop + pixel-7): owner logs in via UI -> /panel; with the owner's own JWT reads categories/products/tables via RLS; superadmin disables via UI -> owner redirected to /iskljucen and RLS reads return empty; superadmin re-enables via UI -> owner back on /panel, same data and same table token readable.

## Files changed
tests/e2e/AS-048.spec.ts
missions/20261212-224210/handoffs/F128-handoff.md

## Commands run
`npx playwright test tests/e2e/AS-048.spec.ts` (0, 2 passed)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0; 383 passed)
`npm run build` (0)

## Decisions made
- Owner-token reads use a separate anon-key client signed in with the owner password (the real JWT, not the service key); the disabled-state check proves RLS venue_is_live() blocks.
- Used UI for both disable and enable (second browser context for superadmin).
- Guest QR route part is deferred to F040/F088 per spec.

## Out-of-scope work needed
Resolve table token through guest route before/during/after disable (F040/F088).

## Blockers

## Autonomous decisions

## Notes for the next worker
No MCP used. Dev-server prerender warnings about Date.now() in /panel layout appear in Playwright output (pre-existing, not from this change).
