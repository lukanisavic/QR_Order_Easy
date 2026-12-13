# Handoff: F022 — Odobravanje i odbijanje lokala

## Status
COMPLETE

## Assertions covered
AS-043: PASS — unit (akcija, logika, UI) + e2e: nakon odobrenja vlasnik se prijavljuje na /panel (prije toga /na-cekanju)
AS-044: PASS — unit: trial_ends_at = trenutak odobrenja + tačno 30 dana; e2e: razlika 29.9–30.1 dana u bazi
AS-045: PASS — unit + e2e: odbijanje traži potvrdu (Otkaži ne mijenja ništa), status rejected, odbijeni vlasnik završava na /na-cekanju („Zahtjev nije odobren“) i /panel ga vraća

## Files changed
src/lib/admin/venue-decision.ts
src/app/admin/lokali/[id]/actions.ts
src/components/admin/venue-actions.tsx
src/components/admin/venue-card.tsx
src/components/admin/venues-section.tsx
messages/sr.json
messages/en.json
tests/unit/AS-043-venue-decision-logic.test.ts
tests/unit/AS-043-decide-action.test.ts
tests/unit/AS-043-venue-actions.test.tsx
tests/unit/AS-041-venues-section.test.tsx (mock akcija)
tests/e2e/AS-043.spec.ts

## Commands run
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (0) — 49 files, 337 tests, coverage 97.3% lines
`npx playwright test tests/e2e/AS-043.spec.ts` (0) — 2 passed (desktop-chromium, pixel-7)
Supabase MCP: nije potrebno (nema promjene šeme/RLS; venues_update već dozvoljava superadminu, venues_guard trigger pušta superadmina)

## Decisions made
- Dugmad Odobri/Odbij su na kartici lokala na čekanju u /admin (nema posebne /admin/lokali/[id] stranice); akcija je u src/app/admin/lokali/[id]/actions.ts kako piše spec.
- UPDATE ima `.eq("status","pending")` pa se već odlučen lokal ne može ponovo mijenjati (greška notPending); odbijanje mijenja samo status, odobrenje status+trial_ends_at.
- Uloga se provjerava na serveru (getVenueAccess === superadmin) plus RLS; zod šema za venueId/odluku.
- Odbijeni vlasnik i dalje ide na postojeći /na-cekanju (tekst „Zahtjev nije odobren“ ostao); nova ruta nije uvedena (van opsega).

## Out-of-scope work needed
Neutralan URL umjesto /na-cekanju za odbijene (napomena orkestratora) — nije rađeno, utiče na middleware/route-guard i AS-029 testove.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: potvrda samo za odbijanje (spec: "Dugme Odbij sa potvrdom"); odobravanje je jedan klik.

## Notes for the next worker
Manual: prijava kao superadmin -> /admin -> kartica u „Na čekanju“ -> Odobri (status Proba, toast) ili Odbij -> Da, odbij. Screenshot nije snimljen; e2e provjerava vidljivost. Lokalni npm test zna trajati > 2 min.
