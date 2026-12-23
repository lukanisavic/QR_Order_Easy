# Handoff: F086 — Demo lokal za isprobavanje

## Status
COMPLETE

## Assertions covered
AS-164: PASS — unit test sa memorijskom bazom (sadržaj, idempotencija, rollback po koraku, tuđi lokal netaknut, test-data-rules ne bira demo) + živi read-only test (lokal "Caffe Bar Demo" active, 7 kategorija sa /galerija/ slikama, 25 proizvoda, 6 stolova, vlasnik i zaposleni). Isti živi test potvrđen i poslije punog testa (teardown demo nije dirnuo: 1 lokal, 25 proizvoda).

## Files changed
src/lib/demo/demo-venue.ts
scripts/seed-demo.ts
package.json (script seed-demo)
.env.example (DEMO_OWNER_PASSWORD, DEMO_STAFF_PASSWORD, prazno)
tests/unit/AS-164-demo-venue-seed.test.ts
tests/unit/AS-164-demo-venue-live.test.ts
missions/20261212-224210/handoffs/F086-handoff.md

## Commands run
Supabase MCP list_tables / execute_sql (SELECT only): prije seeda nije bilo demo lokala; poslije: 1 demo lokal, 25 proizvoda (0)
`npm run seed-demo` (0) kreirano; drugo pokretanje: "već postoji", dodato 0/0/0 (0)
`npx vitest run tests/unit/AS-164` (0) 22 testa
`npx tsc --noEmit` (0), `npx eslint` na novim fajlovima (0)
`npm test` (0) 239 fajlova, 1732 testova prošlo, pokrivenost iznad pragova (demo-venue.ts 96% linije/94.8% grane)

## Decisions made
- Bez migracije: samo podaci, preko admin klijenta (kao create-superadmin). Nikakav DDL/GRANT.
- Naziv "Caffe Bar Demo" (funkcionalna odluka 15); nema dugmeta na landingu; lokal status active sa paid_until +1 godina (da ga gating pusti). Pristup samo preko superadmina u admin listi.
- Lokal se nalazi preko profila demo vlasnika (demo.vlasnik), ne po nazivu, pa pravi lokal sa istim imenom nikad ne bi bio dirnut.
- Test-data pravila ne hvataju demo: e-mail vlasnika demo.vlasnik@example.invalid (ne počinje sa "test-"), zaposleni demo.konobar@staff...; naziv ne počinje sa "test". Dokaz: test "nije test podatak".
- Lozinke: iz .env (DEMO_OWNER_PASSWORD/DEMO_STAFF_PASSWORD) ili generisane i ispisane jednom. Ja sam nasumične vrijednosti upisao u lokalni .env (gitignored); nisu u markdown-u/commitu. Korisnička imena: demo.vlasnik, demo.konobar (bez "-").
- Sve ili ništa: svaki korak ima undo, pri grešci se briše sve napravljeno u tom pokretanju; izlaz kodom 1.
- Lib ne uvozi iz aplikacije (Node direktno izvršava .ts), pa su konstante domene duplirane; test provjerava da su jednake pravim.
- Proizvoda je tačno 25 u 7 kategorija; slike /galerija/<key>.webp.

## Out-of-scope work needed
Nema. (Napomena: u živoj bazi ima 24 starih test lokala i 10 test korisnika koji nisu moji; postojali su prije i poslije.)

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Lozinke generisane i upisane u gitignored .env umjesto ispisa u logu, da nikad ne uđu u markdown/chat.
AUTONOMOUS_DECISION: Status active + paid_until (+1 god) umjesto trial, da demo ne istekne usred prezentacije.

## Notes for the next worker
Manuelna provjera (3 koraka): 1) `npm run seed-demo` (dvaput; drugi put dodato 0). 2) Prijava superadmina, lista lokala prikazuje "Caffe Bar Demo". 3) Prijava demo.vlasnik (lozinka iz .env DEMO_OWNER_PASSWORD) otvara panel sa 7 kategorija, 25 proizvoda, 6 stolova. Koraci 2-3 nisu izvršeni u pretraživaču; podaci su potvrđeni upitom u bazi.
Pokrivenost: vidi `npm test` izlaz. Supabase MCP korišten samo za čitanje. Nema screenshota (nema novog ekrana).
