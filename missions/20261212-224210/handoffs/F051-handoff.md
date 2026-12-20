# Handoff: F051 — Okvir panela osoblja

## Status
COMPLETE

## Assertions covered
AS-140: PASS — unit (tabovi, 44 px ciljevi, listanje umjesto prelijevanja) + e2e na 375/768/1280 px, bez vodoravnog prelijevanja (desktop-chromium lokalno)
AS-038: PASS — unit (nav osoblja nema /panel linkova) + e2e: zaposleni na svih 7 /panel ruta završi na /osoblje; postojeći AS-037 e2e i AS-035 unit i dalje prolaze

## Files changed
src/lib/staff/nav.ts
src/components/staff/staff-nav.tsx
src/app/osoblje/layout-content.tsx
src/app/osoblje/page.tsx
src/app/osoblje/stolovi/page.tsx
src/app/osoblje/istorija/page.tsx
src/app/osoblje/proizvodi/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-140-staff-nav.test.tsx
tests/e2e/AS-140-staff-shell.spec.ts
missions/20261212-224210/handoffs/F051-handoff.md

## Commands run
`npm test` (0) — 141 fajlova, 967 testova, grane 90.85%
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test AS-140-staff-shell --project=desktop-chromium` (0)

## Decisions made
- Tabovi Aktivne/Stolovi/Istorija/Proizvodi su vodoravna traka (overflow-x-auto, min-h-11) u layoutu osoblja; link „Moj nalog“ (/nalog) u istoj traci; izbor jezika već postoji u layoutu.
- Tri tab rute (/osoblje/stolovi, /istorija, /proizvodi) su tanki placeholderi sa PageGuard area="osoblje" da tabovi ne vode na 404; F059/F060/F061 ih zamjenjuju sadržajem.
- Page /osoblje zadržava h1 „Panel osoblja“ i dugme odjave (postojeći testovi), plus prazno stanje „Nema aktivnih porudžbina.“
- Nije bilo izmjena baze; MCP nije korišten.

## Out-of-scope work needed
Nema. (F052 puni /osoblje, F059 /osoblje/stolovi, F060 /osoblje/istorija, F061 /osoblje/proizvodi.)

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Rute tabova nazvane srpski (stolovi, istorija, proizvodi) po konvenciji; placeholderi dodati u ovoj funkciji.

## Notes for the next worker
Screenshot telefona: test-results/f051-staff-shell-telefon.png (generiše e2e). Manuelni scenario: prijavi se kao zaposleni, klikni tabove, otvori /panel/stolovi i budi vraćen na /osoblje.

## CI follow-up (2026-12-20)
- Run 50617018568 (94179fe): e2e job red, logs not retrievable without auth. Added `github` reporter in ci.yml and `::error::` lines (plus failed test names/messages) in scripts/check-e2e-projects.mjs.
- Run 50618382874 (reporter commit, no other change): e2e and verify both green, so the first red was an intermittent failure, not the staff nav.
- Local full run (desktop-chromium + pixel-7, 88 tests): 1 failure, test_AS_075_AS_101 on pixel-7: guestCategoryNames returned [] because openGuest did goto to the same URL and F162's history restore reopened the earlier category instead of the grid. Fix: openGuest goes through about:blank first so the history entry is fresh (tests/helpers/guest-e2e.ts). Verified 24/24 with --repeat-each=2 on both projects. No assertions weakened, no retries added.
- Final CI result of the fix commit is reported in the hand-back message.
