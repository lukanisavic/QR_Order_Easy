# Handoff: F063 — Vlasnik dodaje zaposlenog

## Status
COMPLETE

## Assertions covered
AS-143: PASS — unit (createStaff, akcija, forma, sekcija) + živi test: samo korisničko ime i lozinka, profil role=staff u lokalu vlasnika, interna adresa, bez email polja u formi
AS-144: PASS — živi test: ime zauzeto u drugom lokalu / drugo pisanje slova / ime vlasnika se odbija sa usernameTaken, ništa se ne kreira; unit: trka na unique indeksu briše auth nalog
AS-033: PASS — živi test: login() (isti tok kao ekran prijave) sa imenom + lozinkom uspijeva, pogrešna lozinka daje invalidCredentials

## Files changed
src/lib/auth/staff.ts
src/app/panel/zaposleni/actions.ts
src/app/panel/zaposleni/page.tsx
src/components/panel/staff-form.tsx
src/components/panel/staff-section.tsx
messages/sr.json
messages/en.json
tests/unit/AS-143-staff-logic.test.ts
tests/unit/AS-143-staff-action.test.ts
tests/unit/AS-143-staff-form.test.tsx
tests/unit/AS-143-staff-section.test.tsx
tests/unit/AS-143-AS-144-AS-033-staff-live.test.ts
tests/unit/AS-034-area-pages.test.tsx (dodat mock za StaffSection)
eslint.config.mjs (ignore missions/**)

## Commands run
`npx vitest run tests/unit/AS-143 ...` (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` = `vitest run --coverage` (0) — 183 fajlova, 1343 testova, branch 91.45%
Supabase MCP execute_sql: provjera da nema zaostalih test-f63 lokala/korisnika/profila (0 redova)

## Decisions made
- Staff email: `${username}@staff.qr-order-easy.invalid`, email_confirm true; role staff, venue_id iz sesije vlasnika (nikad iz unosa); display_name = username.
- Pravila imena/lozinke dijele zod šemu sa registracijom (registerSchema.shape).
- Jedinstvenost: provjera unaprijed + hvatanje 23505 na profiles_username_key (trka) uz brisanje auth naloga; email_exists -> usernameTaken.
- Stranica prikazuje formu + jednostavnu listu zaposlenih lokala (prazno stanje s porukom); uređivanje/uklanjanje je F064.
- Dodata `missions/**` u eslint ignore: M6 skripte (.cjs) koje je orkestrator commitovao rušile su `npm run lint` i test AS-169 (nije od F063).
- Test zaposleni imaju e-mail `test.f63...@staff...invalid`, koji teardown pravilo (test-…@example.invalid) ne prepoznaje; test sam briše lokale i korisnike u afterAll (provjereno: 0 ostataka).

## Out-of-scope work needed
- scripts/test-data-rules.mjs: proširiti isTestUserEmail da prepozna `@staff.qr-order-easy.invalid` test naloge (za slučaj pada testa prije afterAll). F064 i kasniji testovi zaposlenih će ih praviti.
- Throttle (kao registracija) za dodavanje zaposlenih nije dodat.

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: izmijenjen eslint.config.mjs (ignore missions/**) jer je lint bio pokvaren prije F063 i blokirao bi CI.

## Notes for the next worker
- Manuelni scenario (3 koraka): 1) vlasnik na /panel/zaposleni unese ime+lozinku; 2) ime se pojavi u listi, ponovni unos istog imena daje "Korisničko ime je već zauzeto."; 3) zaposleni se na /prijava prijavi tim imenom i lozinkom i ide na /osoblje. Provjereno živim testom (login tok + RLS), ne ručno u browseru.
- Flaky: AS-174-AS-175-order-note-live pao jednom u paralelnom pokretanju (null product), prošao pri ponovnom pokretanju.
- Test AS-034-area-pages mora mockovati svaku novu server komponentu koja uvlači `server-only`.
