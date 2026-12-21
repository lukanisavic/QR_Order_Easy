# Handoff: F072 — Superadmin: statistika lokala

## Status
COMPLETE

## Assertions covered
AS-051: PASS — unit UI testovi (7) i živi testovi (3: superadmin vidi brojeve/najprodavanije/prosječno vrijeme; vlasnik drugog lokala i zaposleni ne vide; čitanje ne mijenja drugi lokal) prolaze.

## Files changed
src/app/admin/lokali/[id]/page.tsx (nova stranica, PageGuard area admin)
src/components/admin/venue-stats-section.tsx (nova server komponenta; koristi loadOwnerStats iz F069, bez duplirane logike)
src/components/admin/venues-section.tsx (link "Statistika" na kartici lokala)
src/app/admin/layout-content.tsx, src/app/admin/lokali/[id]/lozinka/page.tsx, src/components/admin/venue-menu-section.tsx (a -> Link: nova dinamička ruta [id] je aktivirala lint pravilo no-html-link-for-pages na tri postojeća linka)
messages/sr.json, messages/en.json (AdminVenueStats, viewStats)
tests/unit/AS-051-admin-venue-stats-ui.test.tsx
tests/unit/AS-051-admin-venue-stats-live.test.ts

## Commands run
`npx vitest run tests/unit/AS-051 tests/unit/AS-037-page-guards.test.ts` (0)
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npm test` (see Notes)

## Decisions made
- Detalj lokala nije postojao (samo /meni i /lozinka), pa je napravljen /admin/lokali/[id]/page.tsx sa istim statistikama kao vlasnik (brojevi danas/sedmica/mjesec, prosječno vrijeme posluženja, najprodavaniji sa periodima), bez grafikona (AS-051 ga ne traži).
- Podaci iz dnevnih tabela preko loadOwnerStats; RLS (is_superadmin) je druga linija odbrane; requireRole("admin") + PageGuard na serveru.
- Nema novih tabela ni migracija; nije korišćen MCP (RLS pročitan iz migracije 20261228100000_daily_stats.sql, potvrđen živim testom).
- Nije dodat guest e2e spec (nije gostinjska funkcija).

## Out-of-scope work needed
Nema.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: grafikon izostavljen u detalju lokala jer AS-051 traži samo broj porudžbina, najprodavanije i prosječno vrijeme.

## Notes for the next worker
- Ručna provjera (3 koraka): prijavi se kao superadmin; /admin/lokali -> "Statistika" na kartici lokala; vidi brojeve, prosječno vrijeme, najprodavanije i promijeni period.
- Prvi puni run: AS-169 lint pao zbog tri `<a>` linka (ispravljeno, ponovo prolazi) i AS-155 server_error toast (flaky, prolazi kad se pokrene sam).
