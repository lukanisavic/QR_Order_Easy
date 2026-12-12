# Handoff: F006 — Praćenje grešaka (Sentry)

## Status
COMPLETE

## Assertions covered
AS-167: PASS — unit tests: opcije samo uz DSN, server config init samo uz DSN, register() za nodejs/edge, probna ruta baca grešku u razvoju a 404 u produkciji; build prolazi bez SENTRY_AUTH_TOKEN; ručno: dev /dev/sentry-test vraća 500 sa greškom u logu (slanje na Sentry servis nije provjereno sa mreže).

## Files changed
package.json
package-lock.json
next.config.ts
.env.example
sentry.server.config.ts
sentry.edge.config.ts
src/instrumentation.ts
src/instrumentation-client.ts
src/lib/sentry.ts
src/app/dev/sentry-test/page.tsx
tests/unit/AS-167.test.ts

## Commands run
`npm i @sentry/nextjs --legacy-peer-deps` (0)
`npm i -D vite@8.4.2 --legacy-peer-deps` (0)
`npm test` (0) — 7 fajlova, 36 testova, pokrivenost 93.75% lines / 93.54% branches / 94.11% funcs
`npm run lint` (0)
`npm run typecheck` (0)
`npm run build` (0) — bez SENTRY_AUTH_TOKEN
`next dev -p 3111` + curl: / 200, /dev/sentry-test 500 (namjerna greška)

## Decisions made
- @sentry/nextjs 11.27.0: withSentryConfig se uvozi iz "@sentry/nextjs/config" (nije u glavnom exportu u v11).
- Logika opcija u src/lib/sentry.ts (čista funkcija): DSN prazan => Sentry isključen; tracesSampleRate 0.1; sendDefaultPii false; bez Session Replay.
- Source mape isključene kada nema SENTRY_AUTH_TOKEN; telemetry isključen.
- Obični `npm i` pada zbog ESLint 10 peer sukoba (eslint-config-next); korišten --legacy-peer-deps, koji je izbacio peer `vite` pa je dodan eksplicitno kao devDependency (vitest ga traži).
- Nedostajući DSN nije greška (spec: isključeno kada nije postavljen) — odstupanje od opšteg "jasna greška" jer je Sentry opcioni.
- Dodano SENTRY_AUTH_TOKEN (samo ime) u .env.example.

## Out-of-scope work needed
- src/instrumentation-client.ts nije pokriven testovima (browser init); prag i dalje prolazi.
- Provjera da događaj stvarno stiže u Sentry dashboard zahtijeva ručni pregled (orchestrator/korisnik).
- Globalni error boundary (global-error.tsx) koji šalje React greške u Sentry nije dodan.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: vite dodan kao devDependency radi --legacy-peer-deps instalacije.
AUTONOMOUS_DECISION: DSN opcioni (isključen bez greške), prema Draft scope "isključeno kada DSN nije postavljen".

## Notes for the next worker
Instalirati pakete sa `npm i --legacy-peer-deps`. Ručni scenario: 1) `npm run dev`; 2) otvoriti /dev/sentry-test; 3) vidjeti grešku u terminalu i događaj u Sentry projektu (region DE).
