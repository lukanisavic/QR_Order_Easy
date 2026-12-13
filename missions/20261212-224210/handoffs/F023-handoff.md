# Handoff: F023 — Isključivanje, uključivanje i „Aktivan (plaćen)“

## Status
COMPLETE

## Assertions covered
AS-046: PASS — unit (logika, akcija, UI sa potvrdom) + e2e: isključen lokal, kategorije i token stola ostaju u bazi
AS-048: PASS — e2e: nakon uključivanja status je Proba, kategorije i isti QR token stola postoje; RLS venue_is_live vraća pristup (status trial/active)
AS-049: PASS — unit + e2e: datum „plaćeno do“, status Aktivan (plaćen), prikazano na kartici (venue-paid-until)

## Files changed
src/lib/admin/venue-plan.ts
src/app/admin/lokali/[id]/actions.ts
src/components/admin/venue-plan-actions.tsx
src/components/admin/venue-card.tsx
src/components/admin/venues-section.tsx
messages/sr.json
messages/en.json
tests/unit/AS-046-venue-plan-logic.test.ts
tests/unit/AS-046-venue-plan-actions.test.tsx
tests/unit/AS-049-plan-action.test.ts
tests/unit/AS-041-venues-section.test.tsx (mock)
tests/e2e/AS-046.spec.ts

## Commands run
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (0 za sve osim jednog AS-060 mrežnog flake-a; AS-060 odvojeno prošao 10/10)
`npx playwright test tests/e2e/AS-046.spec.ts` (0) — 2 passed (desktop-chromium, pixel-7)
Supabase MCP: nije potrebno (nema promjene šeme/RLS)

## Decisions made
- Nema nove migracije: venues_update već dozvoljava superadminu, status enum već ima disabled/active.
- Isključivanje mijenja samo status; ponovno uključivanje vraća „active“ ako postoji paid_until, inače „trial“.
- Akcija radi samo nad lokalima u trial/active/disabled (pending/rejected -> notChangeable), update ima .in("status") protiv trke.
- Oznaka statusa active promijenjena u „Aktivan (plaćen)“; datum „Plaćeno do“ prikazan na kartici (FUNKCIONALNE-ODLUKE #14); bez automatskog isključivanja.
- Isključivanje traži dijalog potvrde; uključivanje i plaćeno ne.

## Out-of-scope work needed
Lista „ističe za 7 dana“ (F104). Lokalni prikaz isključenog lokala gostu/vlasniku već pokriva /iskljucen ruta iz ranijih dijelova.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: ponovno uključivanje vraća trial/active po paid_until jer spec ne definira ciljni status.

## Notes for the next worker
Manual: prijava kao superadmin -> /admin -> kartica lokala u probi -> Isključi -> Da, isključi (status Isključen) -> Uključi -> Aktivan (plaćen) + datum -> Sačuvaj. Screenshot nije snimljen.
