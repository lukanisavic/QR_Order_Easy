# Handoff: F064 — Lista zaposlenih, nova lozinka, uklanjanje

## Status
COMPLETE

## Assertions covered
AS-145: PASS — lista zaposlenih lokala (server komponenta + StaffList); živi test: vlasnik vidi tačno svoje zaposlene
AS-146: PASS — nova lozinka: unit (logika, akcija, dijalog) + živi test (nova radi, stara ne, ostali zaposleni netaknuti)
AS-147: PASS — uklanjanje (dijalog potvrde, deleteUser): živi test: prijava odbijena, stara sesija nevažeća, profil nestaje, ime opet slobodno; porudžbine sa accepted_by ostaju (accepted_by=null, accepted_by_name sačuvan)
AS-148: PASS — živi test: RLS i filter lokala; vlasnik drugog lokala dobija notFound za lozinku i uklanjanje

## Files changed
src/lib/auth/staff.ts
src/app/panel/zaposleni/actions.ts
src/components/panel/staff-section.tsx
src/components/panel/staff-list.tsx
messages/sr.json
messages/en.json
scripts/test-data-rules.mjs
tests/unit/AS-165-test-data-rules.test.ts
tests/unit/AS-143-staff-section.test.tsx
tests/unit/AS-145-staff-manage-logic.test.ts
tests/unit/AS-145-staff-manage-action.test.ts
tests/unit/AS-145-staff-list.test.tsx
tests/unit/AS-145-AS-146-AS-147-AS-148-staff-manage-live.test.ts

## Commands run
`npx vitest run tests/unit/AS-145 AS-143 AS-165 AS-034` (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` = vitest run --coverage (0) — branch 91.48%
Supabase MCP execute_sql: provjera zaostalih test podataka (nijedan iz F064; svi postojeći su iz ranijih puštanja)

## Decisions made
- Brisanje naloga (admin.deleteUser) briše profil kaskadno; FK orders.accepted_by je ON DELETE SET NULL i radi bez smetnji jer guard trigger preskače sesije bez korisnika; živi test to potvrđuje (snapshot imena ostaje).
- Cilj akcije mora biti role=staff i isti venue_id kao vlasnik; inače `notFound` (ne otkriva tuđe naloge). Vlasnik se ne može ukloniti ovim putem.
- test-data-rules: domen @staff.qr-order-easy.invalid se bira samo ako adresa počinje sa `test-` ili `test.` i ima sufiks pokretanja; dodat test u AS-165 fajl.
- Nema nove migracije: preimenovanje nije u opsegu, pa profiles_guard nije mijenjan.
- Nije dodat Playwright spec ni zapis u REQUIRED_SPECS (nije guest tok); panel tok pokrivaju unit + živi testovi.

## Out-of-scope work needed
- Nema.

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: nema Playwright toka kroz panel; živi integracioni testovi sa pravim sesijama pokrivaju isto ponašanje.

## Notes for the next worker
- Manuelni scenario (3 koraka): 1) vlasnik na /panel/zaposleni klikne "Nova lozinka" i unese novu; 2) zaposleni se prijavi novom lozinkom, stara ne radi; 3) vlasnik klikne "Ukloni" i potvrdi, zaposleni nestaje iz liste i ne može se prijaviti. Provjereno živim testovima, ne ručno u browseru.
- Živi testovi moraju postaviti lokal na status active (registerOwner ga pravi kao pending), inače RLS zaposlenom ne dozvoljava rad.
