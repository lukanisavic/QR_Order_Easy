# Handoff: F015 — Prijava korisničkim imenom ili emailom

## Status
COMPLETE

## Assertions covered
AS-030: PASS — živi test: zaposleni (interna adresa) i vlasnik se prijavljuju korisničkim imenom (i velikim slovima); unit testovi logike, akcije, forme
AS-031: PASS — živi test: vlasnik i superadmin se prijavljuju emailom (i velikim slovima)
AS-032: PASS — živi + unit: nepoznat korisnik, pogrešna lozinka, prazan unos, nepoznat email daju identičan rezultat invalidCredentials; poruka ista na sr i en

## Files changed
src/lib/auth/login.ts
src/app/(auth)/prijava/page.tsx
src/app/(auth)/prijava/login-form.tsx
src/app/(auth)/prijava/actions.ts
messages/sr.json, messages/en.json (ključ Login)
tests/unit/AS-030-login-logic.test.ts, AS-030-login-action.test.ts, AS-030-login-form.test.tsx, AS-030-login-page.test.tsx, AS-030-login-live.test.ts

## Commands run
`npm test` (0) — 28 fajlova, 155 testova, grane 91.7%
`npm run lint` (0)
`npm run typecheck` (0)

## Decisions made
- login(admin, signIn, raw, next) je čista logika; action samo veže Supabase server klijent i redirect.
- Ako identifikator sadrži @ -> email (lowercase); inače profiles.username (citext) -> admin getUserById -> email (radi za zaposlene sa internom adresom i vlasnike).
- Svaki neuspjeh (validacija, nepoznat korisnik, pogrešna lozinka) -> "invalidCredentials"; samo 5xx od Supabase i izuzeci -> "generic" (izuzeci u Sentry bez ličnih podataka).
- safeNext: samo putanje koje počinju sa "/" (bez "//", "\", kontrolnih znakova), inače /panel. Provjerava se i na stranici i u akciji.
- react-hook-form nije korišten (isti pristup kao F013: useActionState).

## Out-of-scope work needed
- F016: preusmjerenje po ulozi (sada `next` ili /panel).
- Nema linka na /prijava sa landinga/registracije i obrnuto.
- Nema rate limita na prijavu; nema odjave.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Lozinka max 72 znaka u šemi prijave (usklađeno sa registracijom).

## Notes for the next worker
- Manuelna provjera (3 koraka): 1) otvoriti /prijava, vidi se jedno polje + lozinka; 2) pogrešni podaci -> "Pogrešno korisničko ime/email ili lozinka"; 3) ispravni -> /panel. Izvršeno kroz živi test i unit testove; dev server nije pokretan.
- Dva postojeća živa testa (AS-081, AS-057) su jednom pala zbog tajmauta/trke pod opterećenjem, pa prošla; vjerovatno nestabilna.
- Supabase MCP nije korišten.
