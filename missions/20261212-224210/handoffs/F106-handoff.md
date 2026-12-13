# Handoff: F106 — Čista instalacija paketa i global-error za Sentry

## Status
COMPLETE

## Assertions covered
AS-169: PASS — rm -rf node_modules && npm ci prolazi bez ERESOLVE i bez peer upozorenja; lint, typecheck, test, build prolaze
AS-167: PASS — novi test potvrđuje da global-error poziva Sentry.captureException; postojeći Sentry testovi prolaze

## Files changed
package.json
package-lock.json
src/app/global-error.tsx
tests/unit/AS-167-global-error.test.tsx
missions/20261212-224210/handoffs/F106-handoff.md

## Commands run
`rm -rf node_modules package-lock.json && npm install` (0)
`rm -rf node_modules && npm ci` (0) — bez ERESOLVE, bez peer warn, 0 vulnerabilities
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 37 testova, pokrivenost 93.6% stmts
`npm run build` (0)

## Decisions made
- eslint spušten sa ^10 na ^9.39.0: eslint-plugin-react 7.37.5 (iz eslint-config-next 16.5.1) podržava samo ESLint do ^9.7, a eslint-config-next peer je ">=9.0.0". Time nestaju peer konflikti bez .npmrc.
- vite ^8.4.2 ostaje (vitest 5 ga koristi); nije bilo konflikta.
- Lock fajl regenerisan (node_modules i lock obrisani) i commitovan.
- global-error.tsx koristi hardkodiranu srpsku poruku jer next-intl provider nije dostupan u global-error (zamjenjuje root layout).

## Out-of-scope work needed
- eslint 9.39.5 ispisuje "deprecated / no longer supported" upozorenje; čim eslint-plugin-react podrži ESLint 10, može se ponovo podići.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: downgrade na ESLint 9 umjesto override-a peer zavisnosti, jer je to zvanično podržana kombinacija.

## Notes for the next worker
- Test za global-error rendera u document.documentElement jer komponenta vraća <html>.
