# Handoff: F164 — Zahtjev za plaćanje bez iznosa

## Status
COMPLETE

## Assertions covered
AS-190: PASS — unit (5 testova u AS-190-payment-request-no-total.test.tsx: kartica/gotovina/poziv konobara bez "€" i bez iznosa, sto + način + "Riješeno") i e2e na desktop-chromium i pixel-7 (AS-190-guest-payment-no-total.spec.ts); funkcija ne postoji u živoj bazi (provjereno kroz MCP). AS-180 je povučen (testovi uklonjeni).

## Files changed
- src/components/staff/service-request-card.tsx (uklonjen iznos, upozorenje o neposluženim, skeleton, greška, osvježavanje)
- src/lib/staff/table-total.ts (obrisan)
- src/lib/supabase/database.types.ts (uklonjen tip table_payment_total)
- messages/sr.json, messages/en.json (uklonjeni total, totalError, unserved u StaffRequests)
- supabase/migrations/20261226100000_drop_table_payment_total.sql (nova; stara migracija netaknuta)
- tests/unit/AS-190-payment-request-no-total.test.tsx, tests/e2e/AS-190-guest-payment-no-total.spec.ts (novi)
- tests/unit/AS-180-* (3 fajla) i tests/e2e/AS-180-guest-payment-total.spec.ts (obrisani)
- scripts/check-e2e-projects.mjs, tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts (REQUIRED_SPECS: AS-180 -> AS-190)
- Teardown-safety: scripts/test-data-rules.mjs (novo, čiste funkcije), tests/helpers/live-global-setup.ts, scripts/report-stale-test-data.mjs, tests/unit/AS-165-test-data-rules.test.ts (novo)
- 13 živih unit testova (AS-057, AS-058 x2, AS-062, AS-066, AS-079, AS-081, AS-086, AS-129, AS-131 x2, AS-133, AS-182): e-mail test korisnika dobio prefiks `test-` (inače ga novo pravilo teardown-a ne bi prepoznalo); AS-182 e-mail dobio i sufiks.
- missions/20261212-224210/handoffs/evidence/F164-payment-no-total-*.png (e2e snimci)

## Commands run
`npx tsc --noEmit` (0)
`npx eslint .` (0)
`npx vitest run tests/unit/AS-190 tests/unit/AS-165-test-data-rules ... --coverage.enabled=false` (0)
`npx playwright test AS-190 AS-133-AS-134` (0; 3 passed, desktop-chromium + pixel-7)
`npm test` / `npx vitest run --coverage` (0; 170 fajlova, 1280 testova, branches 91.3%) — prvi pokušaj sam greškom prekinuo vlastitim `timeout`, pa je pušten ponovo do kraja
MCP: apply_migration (drop_table_payment_total), execute_sql (pg_proc broji 0 za table_payment_total), list_migrations, execute_sql (pregled test podataka)

## Decisions made
- Teardown: izbor izdvojen u scripts/test-data-rules.mjs (korisnik: `test-` prefiks + @example.invalid/@x.test + sufiks sa tag-om; lokal: vlasnik (role owner) je takav korisnik ILI naziv počinje sa `test` (bez obzira na slova) + sufiks). Isto pravilo koristi report skripta, bez provjere tag-a (samo prefiks/domena/naziv + starost).
- Teardown sada prvo lista korisnike, pa vlasnike lokala (profiles role=owner), pa briše lokale, pa korisnike.
- Živa migracija je primijenjena preko MCP-a (verzija 20261221123935); repo fajl ima naziv 20261226100000 kao i prethodne (verzije se već razlikuju).
- Uklonjeni prevodi samo za iznos; "noTable" i "kind" ostaju.

## Out-of-scope work needed
- Žive test korisnike AS-030 (`<staffName>@staff.qr-order-easy.invalid`) novo pravilo teardown-a ne pokriva (domena nije dozvoljena); test ih sam čisti. Ako se želi i rezervna mreža, uskladiti domenu sa korisnikom.
- Stari ostaci u živoj bazi (npr. `f061-sb-...@example.invalid`, `f011-*`, `F011 A ...`, `test-e2e-f47 Lokal ...`) su iz ranijih pokretanja; ne diram ih (ima ih 43 lokala / 25 korisnika, 23 test-oblika).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Prefiksirao sam e-mailove u postojećim živim testovima sa `test-` da ih novo, strože pravilo teardown-a i dalje čisti.

## Notes for the next worker
- Test podaci u živoj bazi: ovaj rad nije ostavio nove test lokale ni korisnike (najnoviji postojeći zapis je od 2026-12-21 02:19 UTC, prije početka rada); nijedan pre-existing nije obrisan.
- Nijedan flaky živi test u ovom puštanju.
