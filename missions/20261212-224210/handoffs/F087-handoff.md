# Handoff: F087 — E2E: gost → osoblje → posluženo

## Status
COMPLETE

## Assertions covered
AS-166: PASS — tests/e2e/AS-166-guest-order-flow.spec.ts prošao 3x na desktop-chromium i 3x na pixel-7 (6/6): gost poruči, zaposleni prihvati i vodi do Posluženo, gost vidi svaki status uživo bez reload-a.

## Files changed
tests/e2e/AS-166-guest-order-flow.spec.ts
scripts/check-e2e-projects.mjs
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
missions/20261212-224210/handoffs/evidence/F087-order-served-desktop-chromium.png
missions/20261212-224210/handoffs/evidence/F087-order-served-pixel-7.png
missions/20261212-224210/handoffs/F087-handoff.md

## Commands run
`npx playwright test tests/e2e/AS-166-guest-order-flow.spec.ts --project=desktop-chromium --project=pixel-7` x3 (0, 2 passed each)
`npm test` (vitest run --coverage) (full: 238/239 files; AS-171 live-DB file flaked once with null insert, rerun alone passed 3/3)

## Decisions made
- Naziv fajla sadrži "guest" jer playwright.config GUEST_SPECS inače ne pokreće spec na pixel-7; dodan u REQUIRED_SPECS (min 1) i u jedinični test skripte.
- Podaci preko Fixture (guest-e2e) sa uniqueSuffix() iz live-fixtures; imena "test-e2e-f154 ..." i e-mail "test-e2e-f154-...@example.invalid" odgovaraju pravilima test-data-rules; cleanup() u finally (pada glasno kroz expect).
- Gost koristi `page` (mobilni na pixel-7), zaposleni zasebni browser kontekst; čeka se data-realtime="connected", bez fiksnih pauza.
- Gostove oznake statusa su drugačije od osoblja ("Priprema se" umjesto "U pripremi").
- Nije korišten pravi lokal "Caffe Bar Demo" ni pravi nalozi.

## Out-of-scope work needed
Nema.

## Blockers


## Autonomous decisions
AUTONOMOUS_DECISION: spec nazvan AS-166-guest-order-flow.spec.ts radi pokretanja na pixel-7 (pravilo GUEST_SPECS).

## Notes for the next worker
Manual scenario (3 koraka): 1) gost otvori /m/<token>, doda Espresso, pošalje; 2) zaposleni se prijavi na /osoblje, prihvati; 3) klik "order-advance" tri puta, gost uživo vidi Prihvaćeno, Priprema se, Spremno, Posluženo. Screenshot dokazi u handoffs/evidence/F087-*. Provjera ostataka u živoj bazi urađena na kraju (vidi final report). MCP: Supabase execute_sql za provjeru ostataka.
