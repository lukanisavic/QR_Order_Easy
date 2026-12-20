# Handoff: F162 — Tastatura i „nazad“ u kategorijama

## Status
COMPLETE

## Assertions covered
AS-100: PASS — unit (9 novih testova, 8 pada na starom kodu) i e2e (desktop-chromium lokalno prošao; CI rezultat u Notes)

## Files changed
src/components/guest/category-grid.tsx
tests/unit/AS-100-guest-category-focus.test.tsx
tests/unit/AS-099-AS-101-category-grid.test.tsx
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
tests/e2e/AS-100-guest-category-focus.spec.ts
tests/helpers/open-category.ts
scripts/check-e2e-projects.mjs

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 140 fajlova, 958 testova, grane 90.86%
`npx playwright test AS-100-guest-category-focus --project=desktop-chromium` (0)

## Decisions made
- Fokus se pomjera preko ref-a "focusNext" u effectu poslije promjene prikaza; prvo učitavanje i restore iz history.state ga ne postavljaju.
- popstate čita history.state.guestCategory: ima kategorije -> otvara je (naprijed), nema -> kartice i fokus na karticu.
- Zastarjela/prazna kategorija u history.state: replaceState bez ključa guestCategory.
- Stari unit test je dobio reset history-ja u beforeEach i pravi history.back() umjesto lažnog popstate (stanje je sada izvor istine).
- openCategory helper preskace klik ako je kategorija vec otvorena (nakon reload-a stranica je sama vraca; prvi push je pao na CI zbog toga).
- Nova e2e datoteka dodata u REQUIRED_SPECS skripte i njen unit test.

## Out-of-scope work needed
Nema.

## Blockers
Nema.

## Autonomous decisions
Nema.

## Notes for the next worker
Supabase MCP nije bio potreban (bez promjena šeme). E2E koristi prefiks test-e2e-f162 i čisti za sobom.
