# Handoff: F053 — „Prije X minuta“ na porudžbinama

## Status
COMPLETE

## Assertions covered
AS-124: PASS — unit testovi: svaka kartica prikazuje tekst, broj se mijenja nakon 30 s bez reloada (fake timeri), sr/en oblici (1 minut, 2 minuta, sat vremena), nikad negativno, osvježavanje pri povratku taba

## Files changed
src/lib/staff/time-ago.ts
src/components/staff/time-ago.tsx
src/components/staff/order-board.tsx
messages/sr.json
messages/en.json
tests/unit/AS-124-time-ago.test.tsx
missions/20261212-224210/handoffs/F053-handoff.md

## Commands run
`npm test` (0)
`npm run lint` (0)
`npm run typecheck` (0)
Supabase MCP nije korišten (nema izmjena baze).

## Decisions made
- Čista funkcija timeAgo u src/lib; useNow hook (jedan brojač, 30 s) poziva se jednom u OrderBoard i prosljeđuje se svim karticama.
- Razlika se ograničava na >= 0, pa sat uređaja koji kasni daje „upravo sada“.
- Tekstovi preko ICU plural u next-intl (sr: one/few/other, en: one/other); sat: „sat vremena“ / „# sata“ / „# sati“.
- Playwright tok nije dodan: ponašanje je čisto klijentsko i pokriveno unit testovima sa lažnim timerima; postojeći e2e AS-122/123 nepromijenjen.

## Out-of-scope work needed
Nema.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Ispod 1 minuta prikazuje se „upravo sada“ (spec to ne određuje).

## Notes for the next worker
Manuelni scenario: otvori /osoblje, kartica pokazuje „upravo sada“, nakon ~1 min „prije 1 minut“ bez osvježavanja. CI rezultat je u poruci povratka.
