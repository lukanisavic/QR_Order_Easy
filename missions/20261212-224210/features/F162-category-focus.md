# F162: Tastatura i „nazad“ u kategorijama (M5 scr. FU-14)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F161
**Follow-up of:** F149 (milestones/M5-scrutiny.md, 2. prolaz)

## Assertion IDs covered
- AS-100: Klik na kategoriju prikazuje njene proizvode sa nazivom, opisom i cijenom.

## Problem
Kad se kategorija otvori ili zatvori, fokus tastature/čitača ekrana se gubi. Poslije osvježavanja unutar kategorije u istoriji ostaje stavka viška pa prvo „nazad“ ne radi ništa.

## Clarified implementation (odluka orkestratora)
- Pri otvaranju: fokus na naslov kategorije (tabIndex -1). Pri povratku (dugme ili browser): fokus na karticu iz koje se došlo. Bez pomjeranja fokusa pri prvom učitavanju.
- Osvježavanje unutar kategorije vraća istu kategoriju iz history.state; browser „naprijed“ je ponovo otvara. Ako kategorija više ne postoji ili je prazna: prikazati kartice i očistiti stavku.
- Ovo preuzima dopunu iz F155 o istoriji (tamo se više ne radi).
- Unit test i e2e (naziv fajla sadrži „guest“).

## Definition of done
- Test za svaku navedenu situaciju, sa ID-jem tvrdnje u nazivu; novi testovi padaju na starom kodu.
- lint, typecheck, `npm test` zeleni (grane >= 90%); CI oba joba (verify, e2e) i korak dokaza zeleni na push-ovanom commitu.
- Nema novih zaostalih test podataka u živoj bazi.

## Dopuna orkestratora (2026-12-20, poslije F161)
- `scripts/check-e2e-projects.mjs` ima spisak obaveznih fajlova gosta: novi ili preimenovan e2e fajl gosta dodati i tamo i u test skripte.
