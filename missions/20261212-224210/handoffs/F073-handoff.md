# Handoff: F073 — Superadmin: zbirna statistika

## Status
COMPLETE

## Assertions covered
AS-052: PASS — 6 UI/lib testova + 3 živa testa (delta broja lokala po statusu i porudžbina za test lokale; owner/staff/anon odbijeni; čitanje ne mijenja podatke) prolaze.

## Files changed
supabase/migrations/20261230100000_admin_platform_stats.sql
src/lib/supabase/database.types.ts
src/lib/admin/platform-stats.ts
src/components/admin/global-stats.tsx
src/app/admin/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-052-admin-global-stats-ui.test.tsx
tests/unit/AS-052-admin-global-stats-live.test.ts
tests/unit/AS-034-area-pages.test.tsx (mock nove komponente)

## Commands run
Supabase MCP apply_migration (admin_platform_stats) i execute_sql (provjera ostataka test podataka)
`npx vitest run tests/unit/AS-052 tests/unit/AS-037-page-guards.test.ts` (0)
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npm test` (vitest run --coverage): 1. run pao AS-172/173 (mrežni timeout, prolazi sam); 2. run pao AS-034 (stvarna posljedica mog importa, popravljeno mockom) i AS-057 (mrežni timeout, prolazi sam). Pogođeni fajlovi ponovo zeleni (0).

## Decisions made
- Jedan RPC `public.admin_platform_stats()` (SECURITY INVOKER, eksplicitna provjera is_superadmin, 42501 za ostale; execute samo authenticated) umjesto upita po lokalu; lokali po statusu iz venues, porudžbine kao sum(orders_count) iz daily_venue_stats (ne čita orders).
- "Ukupan broj porudžbina" = završene (posluženo/odbijeno) porudžbine, jer dnevne tabele broje samo njih.
- Prikaz na /admin početnoj (Suspense + skeleton), server komponenta sa requireRole("admin").
- Migracija primijenjena preko MCP-a i dodata u repo.

## Out-of-scope work needed
Nema. Playwright tok nije dodat (admin e2e zahtijeva superadmin prijavu; pokriveno živim i UI testovima).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: broj porudžbina računat iz dnevnih tabela (završene porudžbine), po uputi da se ne čitaju sirove porudžbine.

## Notes for the next worker
- Ručna provjera (3 koraka): prijavi se kao superadmin; otvori /admin; vidi karticu po statusu lokala i ukupan broj porudžbina na vrhu.
- Test podaci: nakon testova nema ostataka (Test F073 lokali i test-f073-* korisnici = 0 u živoj bazi).
- Poznati nestabilni mrežni timeouti u živim testovima pri punom run-u (AS-172/173, AS-057).
