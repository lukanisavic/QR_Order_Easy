# Handoff: F197 — Ojačan demo seed (M9 scrutiny FU-4)

## Status
COMPLETE

## Assertions covered
AS-164: PASS — lokalno `npm test` zelen (živi test: demo postoji, obje prijave uspijevaju; lokalni reseed test preskočen jer je .env baza produkcija); CI na SHA 124e42d: 264 fajla, 1976 testova, ništa preskočeno, uključujući brisanje demo lokala i ponovni seed na lokalnom steku.

## Files changed
src/lib/demo/demo-venue.ts
scripts/seed-demo.ts
tests/unit/AS-164-demo-venue-seed.test.ts
tests/unit/AS-164-demo-venue-live.test.ts
tests/unit/AS-164-demo-reseed-local.test.ts
.github/workflows/ci.yml
missions/20261212-224210/handoffs/F197-handoff.md

## Commands run
`npx vitest run tests/unit/AS-164` (0)
`npm run typecheck` / `npx tsc --noEmit` (0)
`npm run lint` (0)
`npm test` (0) 263 fajla prošlo, 1 preskočen (reseed, samo lokalni stek); 1973 testa, 3 preskočena; pokrivenost 95.59/92.86/93.99/96.5; demo-venue.ts 96.8/93.89/96.15/100
`npm run seed-demo` (0) na živoj bazi: "već postoji", dodato 0/0/0
Supabase MCP execute_sql (samo SELECT), prije i poslije živog seeda
`git push origin main` (0); CI na 124e42d: verify, e2e, smoke, sentry-config success; sentry-delivery skipped

## Decisions made
- Zaostali auth nalog: nova metoda findAuthUser (listUsers po stranicama + provjera profila). Nalog bez profila na fiksnoj demo adresi se briše i pravi iznova (lozinka iz .env / nova). Nalog SA profilom se nikad ne briše, seed staje sa greškom. Nisu korišteni orphan_*_auth_user_id RPC-ovi jer traže nalog stariji od minuta.
- Obje provjere (profili i adrese) idu prije ijednog upisa.
- Pozicije: kategorije od max(postojeće, 0)+1; proizvodi od maksimuma unutar svoje kategorije. Svježi demo dobija iste pozicije kao ranije.
- demo.konobar profil čiji venue_id nije lokal demo vlasnika (ili vlasnika nema) daje grešku, bez upisa.
- paid_until: posljednji korak pri ponovnom pokretanju, na danas+365; duži postojeći rok se ne skraćuje.
- Neuspjela poništavanja (vraćena greška ili izuzetak) navode se u poruci.
- Lažna baza: unique(venue_id, position) za kategorije, dupla auth adresa, kaskada brisanja lokala bez brisanja naloga.
- Živi test više ne preskače kad demo ne postoji; brojevi su >=; provjerava paid_until i signInWithPassword za oba naloga (traži DEMO_OWNER_PASSWORD i DEMO_STAFF_PASSWORD).
- CI verify job prije `npm test` pokreće `npm run seed-demo` sa nasumičnim maskiranim lozinkama, jer bi strogi živi test inače pao na praznom lokalnom steku.
- Reseed test briše demo lokal i radi samo kad je URL localhost/127.0.0.1; pokreće pravu skriptu.
- Bez migracije.

## Out-of-scope work needed
- scripts/seed-demo.ts ispisuje Node upozorenje MODULE_TYPELESS_PACKAGE_JSON (bezopasno, postojalo i ranije).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Izmijenjen .github/workflows/ci.yml (nije izričito naveden u FU-4) kako bi CI mogao ispuniti "fail instead of skip".
AUTONOMOUS_DECISION: Zaostali nalog se briše umjesto ponovnog korištenja, pa se ni jedna postojeća lozinka ne mijenja.

## Notes for the next worker
- Živa baza prije/poslije: 1 lokal (Caffe Bar Demo), 3 auth naloga, 7 kategorija (pozicije 0-6), 25 proizvoda, 6 stolova; hash QR tokena i hash lozinki demo naloga nepromijenjeni. Jedina izmjena: paid_until 2027-12-23 -> 2027-12-24.
- Ništa uživo nije brisano; put "poslije brisanja" dokazan lažnom bazom i CI lokalnim stekom.
- Na lokalnoj mašini sa lokalnim stekom treba prvo `npm run seed-demo` (sa DEMO_*_PASSWORD), inače živi AS-164 test pada.
