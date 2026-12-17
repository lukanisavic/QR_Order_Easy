# Handoff: F043 — Lista proizvoda kategorije

## Status
PARTIAL

## Assertions covered
AS-100: PASS — ProductList prikazuje naziv, opis, cijenu; CategoryGrid prikazuje samo proizvode svoje kategorije (unit + e2e).
AS-079: PASS — nedostupan proizvod ima oznaku „Nije dostupno“ i nikad dugme „Dodaj“; dostupan ga ima kad je zadat onAdd (unit + e2e anon).
AS-076: PASS — sve cijene preko formatPrice („3,50 €“, „12,00 €“).

## Files changed
src/components/guest/product-list.tsx (new)
src/components/guest/category-grid.tsx
messages/sr.json
messages/en.json
tests/unit/AS-100-AS-079-AS-076-product-list.test.tsx (new)
tests/e2e/AS-100-AS-079-guest-products.spec.ts (new)

## Commands run
`npm run typecheck` (0)
`npm run lint` (0)
`npx vitest run` on the two category/product unit files (0 — 33/33)
`npx vitest run --coverage` (0 — 112 files, 761 tests passed; an earlier run had 3 load-related timeouts, rerun clean)

## Decisions made
- Proizvodi se već prikazuju unutar kartice kategorije (F042); izdvojeno u ProductList umjesto dodavanja klik-za-otvaranje, da se ne lome F042 testovi.
- Dugme „Dodaj“ postoji samo uz onAdd prop (korpa još ne postoji); nedostupni proizvodi ga nikad nemaju.
- e2e koristi anon rutu /m/[token]; service ključ samo za pripremu podataka. Pokriva i sakriven proizvod, svježu cijenu i tuđi lokal (AS-072/074/075 gostova polovina).

## Out-of-scope work needed
- Korpa (sljedeći feature) treba proslijediti onAdd; CategoryGrid je server komponenta pa treba klijentski omotač.

## Blockers
BLOCKER: GitHub CI job `e2e` is red on commits af02ea2, the empty re-run commit, and a935d64 (job `verify` not confirmed separately); cause unknown because job logs need admin rights and auto mode denied use of the stored git credential to download them.
TRIED: New e2e spec passes locally on desktop-chromium against the real Supabase project (1 passed). Fixed a plausible bulk-insert null-column issue (a935d64). Full vitest suite green (112 files, 761 tests). Previous CI run (F145) was green, so the break comes from this feature's changes (new spec or ProductList/CategoryGrid DOM).
NEEDED: Read the e2e job log (needs repo admin/token) to see which spec fails.
SUGGESTED FOLLOWUP: Open the failing GitHub Actions e2e log for the run on commit a935d64, identify the failing Playwright test (suspect tests/e2e/AS-100-AS-079-guest-products.spec.ts under local Supabase in CI, or parallel-worker interference with another spec), fix it, push and confirm both verify and e2e are green.

## Autonomous decisions
AUTONOMOUS_DECISION: Kategorija ostaje uvijek raširena (bez toggle-a) jer je to već ponašanje F042 pokriveno testovima.

## Notes for the next worker
- Prvi puni `npm test` imao 3 pada pod velikim opterećenjem (waitFor timeouti u nepovezanim fajlovima); fajlovi ovog feature-a prolaze. Vidi commit/CI.
