# Handoff: F014 — Ekran „Čeka se odobrenje“

## Status
COMPLETE

## Assertions covered
AS-029: PASS — unit (stranica, čista logika), živa baza (prijavljeni pending vlasnik -> requirePanelAccess preusmjerava na /na-cekanju), e2e (registracija -> ekran sa dugmetom Odjavi se)
AS-045: PASS — odbijeni vlasnik: unit + živa baza + e2e (poruka „Zahtjev nije odobren“, nema pristupa panelu). Sama akcija odbijanja superadmina je F022; ovdje je status postavljen admin klijentom.

## Files changed
src/lib/auth/venue-access.ts (čista logika)
src/lib/auth/venue-access.server.ts (getVenueAccess, requirePanelAccess)
src/app/(auth)/na-cekanju/page.tsx, actions.ts (premješteno iz src/app/na-cekanju; ruta ista)
messages/sr.json, messages/en.json (namespace Pending)
tests/unit/AS-029-venue-access.test.ts, AS-029-pending-page.test.tsx, AS-029-venue-access-server.test.ts
tests/e2e/AS-029.spec.ts
tests/unit/AS-024-register-page.test.tsx (uklonjen test placeholdera, zamijenjen novim)

## Commands run
`npm test` (0) — 23 fajla, 137 testova, pokrivenost 93.8% linija / 91% grana
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test tests/e2e/AS-029.spec.ts tests/e2e/AS-024.spec.ts` (0) — 6 testova, desktop + pixel-7

## Decisions made
- Za F016/F017: `requirePanelAccess()` (server-only) poziva se na vrhu /panel layouta; neprijavljene šalje na /prijava, pending/rejected/disabled/bez profila na /na-cekanju; superadmin i trial/active prolaze. Čista `resolveVenueAccess` / `panelRedirectFor` su testabilne bez baze.
- Čitanje ide kroz korisnički klijent (RLS), ne admin.
- Stranica na /na-cekanju preusmjerava odobrene na /panel, neprijavljene na /prijava; prikazuje i stanje „disabled“.
- Prijava vlasnika (/prijava) ne postoji još; odbijeni vlasnik koji se prijavi vidi samo ovaj ekran, a /panel ga vraća ovdje.
- Nema skeletona/toasta: ekran je statičan, bez izmjena podataka (osim odjave).

## Out-of-scope work needed
- /prijava stranica (login) i stvarni /panel nisu izrađeni; kad nastanu, pozvati requirePanelAccess.
- F022: superadmin akcija odbijanja.
- Dev log upozorenje „blocking-prerender-current-time“ pri renderu stranice (Next dev, ne utiče na testove).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Ključ Register.pendingTitle ostavljen (neiskorišćen); novi tekstovi u namespace-u Pending.
AUTONOMOUS_DECISION: Stranica premještena u (auth) grupu kako spec navodi.

## Notes for the next worker
- Manuelna provjera (3 koraka, lokalni server, izvršeno kroz Playwright): 1) registruj vlasnika, vidi „Vaš lokal čeka odobrenje“; 2) postavi status lokala na rejected i osvježi, vidi „Zahtjev nije odobren“; 3) „Odjavi se“ vodi na /.
- Nakon brisanja/premještanja ruta obrisati .next/types da typecheck ne pada.
- Supabase MCP nije korišten.
