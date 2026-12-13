# Handoff: F017 — Blokada za isključene lokale

## Status
COMPLETE

## Assertions covered
AS-039: PASS — unit testovi (ekran /iskljucen sa porukom, kontaktom i odjavom; vlasnik i zaposleni disabled lokala blokirani u /panel i /osoblje; status se čita pri svakom zahtjevu preko layout guarda; drugi lokali/uloge nepogođeni; nedisabled korisnici preusmjereni)

## Files changed
src/app/iskljucen/page.tsx (nov)
src/config/site.ts (nov: kontakt platforme)
src/lib/auth/venue-access.ts (DISABLED_PATH, panelRedirectFor)
src/lib/auth/roles.ts (homeFor disabled -> /iskljucen)
src/app/(auth)/na-cekanju/page.tsx (koristi zajednički logout(); disabled -> /iskljucen)
src/app/(auth)/na-cekanju/actions.ts (obrisan, stari logoutAction)
messages/sr.json, messages/en.json (ključ Disabled)
tests/unit/AS-039-disabled-gate.test.tsx (nov)
tests/unit/AS-029-pending-page.test.tsx, AS-029-venue-access.test.ts, AS-029-venue-access-server.test.ts (prilagođeni novom ponašanju)

## Commands run
`npm test` (0) — 33 fajla, 182 testa
`npm run lint` (0)
`npm run typecheck` (0)
`npm run build` (0)

## Decisions made
- Isključen lokal vodi na /iskljucen (ne /na-cekanju); sve layout provjere (requireRole/requirePanelAccess) idu preko homeFor/panelRedirectFor, pa se status čita iz baze pri svakom renderu, i za već prijavljene korisnike. Podaci se ne diraju.
- Ukinut stari logoutAction; /na-cekanju koristi logout() iz F016 (vodi na /prijava). Test AS-029 prilagođen.
- Poruke na /na-cekanju za "disabled" (Pending.disabledTitle/Body) ostale u messages kao neiskorišćene.
- Sve panel akcije se brane layoutom/RLS; nema još panel server akcija (kasnije F-ovi moraju zvati requireRole/requirePanelAccess).

## Out-of-scope work needed
- Playwright tok sa stvarnim isključenim lokalom nije dodat (nema alata za postavljanje statusa u e2e fixture); pokriveno unit testovima.
- Buduće server akcije panela moraju provjeriti pristup (requirePanelAccess/requireRole) da odbiju disabled lokal.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: src/config/site.ts nije postojao; kreiran sa placeholder kontakt emailom kontakt@qr-order-easy.com — vlasnik treba potvrditi/zamijeniti pravi.

## Notes for the next worker
- Manuelna provjera (3 koraka): 1) u bazi postaviti venues.status='disabled' za lokal; 2) prijaviti se kao vlasnik/zaposleni -> /iskljucen sa porukom i kontaktom; 3) otvoriti /panel ili /osoblje -> vraća na /iskljucen; Odjavi se -> /prijava. (Nije izvršeno na živom serveru; pokriveno unit testovima i uspješnim buildom.)
- Supabase MCP nije korišten.
