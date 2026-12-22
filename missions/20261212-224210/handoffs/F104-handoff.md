# Handoff: F104 — Datum „plaćeno do“ za plaćene lokale

## Status
COMPLETE

## Assertions covered
AS-187: PASS — kartica „Aktivan“ prikazuje „Plaćeno do“ (AS-187-paid-until-card.test.tsx); markPaid upis već pokriven AS-049 testovima; vlasnik ne može mijenjati paid_until (živi test)
AS-188: PASS — expiringVenues uključuje aktivne lokale sa paid_until u narednih 7 dana (Europe/Podgorica), ne isključuje ništa (AS-188-paid-until-expiring.test.ts)

## Files changed
src/components/admin/venue-card.tsx
src/components/admin/venues-section.tsx
messages/sr.json
messages/en.json
tests/unit/AS-041-venues-section.test.tsx
tests/unit/AS-187-paid-until-card.test.tsx
tests/unit/AS-187-paid-until-owner-guard-live.test.ts
tests/unit/AS-188-paid-until-expiring.test.ts

## Commands run
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npm test` (1: samo AS-155 test_AS_156 flaky, prolazi kad se pokrene sam; 1508 prošlo)
`npx vitest run tests/unit/AS-155-venue-settings-ui.test.tsx` (0)
Commit 048fdae, push, CI verify+e2e čekani (vidi Notes)

## Decisions made
- Većina već postojala (F023/F026/F066: schema, markPaid akcija, forma, lista isteka, venues_guard okidač). Dopunjeno samo što nedostaje.
- Red „Proba ističe“ prikazuje se samo za lokale na probi; red „Plaćeno do“ samo za aktivne (napomena orkestratora M3 UX). AS-041 unit test prilagođen (placeholder „nema probe“ sada za status trial).
- Plaćeni lokal sa paid_until u prošlosti: upozorenje „Plaćeni period je istekao“ na kartici; bez automatskog isključivanja (odluka 14); status se ne mijenja.
- Zaštita: okidač venues_guard već zabranjuje vlasniku izmjenu paid_until; potvrđeno novim živim testom (nema nove migracije).

## Out-of-scope work needed
Nema.

## Blockers


## Autonomous decisions
AUTONOMOUS_DECISION: upozorenje o isteklom plaćenom periodu prikazano na kartici (bez promjene statusa), u skladu sa „bez automatskog isključivanja“.

## Notes for the next worker
- Živi test lokal/korisnik: "test-f104 <sufiks>" / test-f104-<sufiks>@example.invalid, brišu se u afterAll (pokriveno test-data-rules).
- Flaky: AS-155 test_AS_156 (jednom pao u punom pokretanju, prošao samostalno).
- Supabase MCP nije bio potreban; šema/okidač provjereni čitanjem migracije 20261213120000 i živim testom.
