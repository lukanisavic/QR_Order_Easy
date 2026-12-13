# Handoff: F013 — Registracija vlasnika

## Status
COMPLETE

## Assertions covered
AS-024: PASS — unit test forme (tačno 4 polja: username, email, password, venueName) + zod + e2e (4 vidljiva inputa)
AS-025: PASS — živi test: duplikat korisničkog imena (bez obzira na velika slova, i ime zaposlenog) odbijen, nijedan lokal/korisnik nije kreiran
AS-026: PASS — živi test: duplikat emaila (i sa velikim slovima) odbijen, nijedan lokal nije kreiran
AS-027: PASS — unit + živi + e2e: lozinka < 8 odbijena porukom, ništa se ne upisuje
AS-028: PASS — živi test: email_confirmed_at postavljen, prijava lozinkom radi odmah; e2e: nakon registracije preusmjerenje na /na-cekanju

## Files changed
src/lib/auth/register-schema.ts
src/lib/auth/register-owner.ts
src/app/(auth)/registracija/page.tsx
src/app/(auth)/registracija/register-form.tsx
src/app/(auth)/registracija/actions.ts
src/app/na-cekanju/page.tsx (privremeni placeholder, F014 ga zamjenjuje)
messages/sr.json, messages/en.json
package.json, package-lock.json (zod dodat kao direktna zavisnost)
tests/unit/AS-024-register-schema.test.ts, AS-024-register-form.test.tsx, AS-024-register-action.test.ts, AS-024-register-owner-live.test.ts, AS-024-register-page.test.tsx
tests/e2e/AS-024.spec.ts
tests/unit/AS-002-i18n.test.tsx (samo TS cast `as unknown as`, jer je novi ugniježđeni ključ Register slomio typecheck)

## Commands run
`npm install zod@^4` (0)
`npm test` (0) — 20 fajlova, 121 testova, pokrivenost 92% linija / 90% grana
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test tests/e2e/AS-024.spec.ts` (0) — desktop + pixel-7, 4 testa

## Decisions made
- Logika u `registerOwner(admin, raw)` prima admin klijenta (testabilno); server action samo veže formu, prijavu (signInWithPassword) i redirect.
- Redoslijed: provjera korisničkog imena (profiles, citext) -> admin.createUser(email_confirm:true) -> venue(pending) -> profile(owner). Svaka greška briše kreirani venue i auth korisnika (nema siročadi); 23505 na profilu se mapira na usernameTaken (trka).
- Poruke su ključevi prevoda (Register.errors.*); rezultat { ok, data } | { ok:false, error, field }.
- react-hook-form nije instaliran; koristi se useActionState sa zajedničkom zod šemom na serveru (izbjegnuta nova zavisnost).
- Neočekivane greške idu u Sentry (bez ličnih podataka); korisnik vidi opštu poruku.
- Podaci za testove imaju prefiks test-, čiste se u afterAll; broj lokala se provjerava samo za lokale tog pokretanja (paralelni testovi).

## Out-of-scope work needed
- F014: pun ekran /na-cekanju (trenutno placeholder sa naslovom).
- Nema linka na /registracija sa landinga ni forme prijave (/prijava) — drugi feature.
- Nema rate limita na registraciju.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Lozinka max 72 znaka (bcrypt granica) uz poruku passwordLong.
AUTONOMOUS_DECISION: display_name profila = korisničko ime.

## Notes for the next worker
- Manuelna provjera (3 koraka, dev server): 1) otvoriti /registracija, vidi se 4 polja; 2) unijeti lozinku od 7 znakova, poruka ispod polja; 3) ispravan unos vodi na /na-cekanju (izvršeno kroz Playwright).
- React server-action forma dodaje skrivene inpute; e2e broji `input:not([type=hidden])`.
- Supabase MCP nije korišten; živa baza provjerena kroz testove sa admin klijentom.
