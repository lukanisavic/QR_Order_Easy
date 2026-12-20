# F160: Tačna oznaka plaćanja i kraj odbrojavanja (M5 scr. FU-11)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F159
**Follow-up of:** F152 (milestones/M5-scrutiny.md, 2. prolaz)

## Assertion IDs covered
- AS-115: Gost ima opciju „Želim da platim“ sa izborom kartica ili keš, koja šalje zahtjev osoblju.
- AS-172: Nakon poziva konobara, gost može ponovo pozvati konobara tek nakon 1 minute; do tada dugme pokazuje da je konobar pozvan.
- AS-173: Nakon zahtjeva za plaćanje, gost može ponovo poslati zahtjev za plaćanje tek nakon 1 minute.

## Problem (reprodukovano u scrutiny-ju, 2. prolaz)
1. `service-buttons.tsx` ne briše zapamćenu vrstu plaćanja kad server vrati cooldown: kartica uspjela, minut kasnije keš sa izgubljenim odgovorom, ponovni pokušaj vraća cooldown, a „Karticom“ pokaže „Poslato ✓“.
2. Potvrda ostaje prikazana na „0:00“ kad odbrojavanje istekne.
3. Ako sat telefona skoči unazad, dugme ostaje predugo zaključano.

## Clarified implementation (odluka orkestratora)
- Na cooldown odgovor obrisati zapamćenu vrstu plaćanja (stanje i localStorage): oba dugmeta zaključana sa neutralnom oznakom „Već poslat zahtjev“.
- Potvrdu ukloniti kad odbrojavanje istekne.
- Preostalo vrijeme nikad više od 60 s; ako sačuvani kraj daje više, svesti na 60 s.
- Testovi: gornji niz; oba dugmeta za plaćanje i poziv konobara se otključaju poslije minuta; sat unazad.
- Bez izmjena baze.

## Definition of done
- Test za svaku navedenu situaciju, sa ID-jem tvrdnje u nazivu; novi testovi padaju na starom kodu.
- lint, typecheck, `npm test` zeleni (grane >= 90%); CI oba joba (verify, e2e) i korak dokaza zeleni na push-ovanom commitu.
- Nema novih zaostalih test podataka u živoj bazi.
