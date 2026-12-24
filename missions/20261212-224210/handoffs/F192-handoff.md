# Handoff: F192 — Prevodi po oblastima + NEXT_REDIRECT šum (F191 FU)

## Status
COMPLETE

## Assertions covered
AS-035: PASS — redirect/notFound digests are filtered from Sentry (beforeSend on server, edge, client); e2e /odbijen specs AS-029/039/043 run locally green (3 passed)
AS-130: PASS — rejection reason length counted in code points on client and server action (emoji at limit accepted, limit+1 refused)

## Files changed
src/lib/sentry.ts
sentry.server.config.ts
sentry.edge.config.ts
src/instrumentation-client.ts
src/lib/orders/status.ts
src/lib/staff/order-actions.ts
src/components/staff/order-actions.tsx
tests/unit/AS-035-F192-redirect-not-logged.test.ts
tests/unit/AS-130-F192-codepoint-length.test.ts
missions/20261212-224210/handoffs/F192-handoff.md

## Commands run
`npx vitest run` targeted AS-130, AS-035, AS-167 (0)
`npx tsc --noEmit` (0)
`npm run lint` (0)
`npx playwright test AS-029 AS-039 AS-043` (0, 3 passed)
`npm test` full suite run before commit (see Notes)

## Decisions made
- Item 2: no app try/catch swallows redirect() (prijava/registracija call redirect outside try). The "NEXT_REDIRECT" lines in the dev log come from Next's own dev-only "instant UI validation" printing the redirect cause; not app code. Added a Sentry beforeSend filter (dropControlFlowEvent) so NEXT_REDIRECT / NEXT_NOT_FOUND never reach Sentry. Kept `onRequestError = Sentry.captureRequestError` unchanged (AS-167 asserts identity).
- Item 4: reasonLength/clampReason use Array.from (code points) like char_length in DB; removed textarea maxLength (UTF-16) and clamp in onChange.

## Out-of-scope work needed
Dev-only NEXT_REDIRECT lines printed by Next's instant validation remain in the dev console (framework behaviour).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Item 1 (per-area translation bundles) not done: root layout provider serves all areas and many shared client components use cross-area namespaces; risk of missing-key visible text breakage. Per spec DoD, only items 2-4 done.

## Notes for the next worker
No live DB test data created.
