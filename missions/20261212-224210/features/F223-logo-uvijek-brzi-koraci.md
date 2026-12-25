# F223: Logo se iscrtava uvijek, brži koraci na početnoj

**Milestone:** M10
**Estimated worker time:** 30 minutes
**Depends on:** F213 (samo redosljed)
**Tag:** [CLARIFIED-AUTO] (izričit zahtjev korisnika 2026-12-25: „nek logo se iscrtava uvijek“, „malo brže da prelazi ovo kako funkcioniše“)

## Assertion IDs covered
- AS-209, AS-005, AS-197

## Clarified implementation
- Animacija učitavanja pri svakom otvaranju/osvježavanju početne, ne samo prvi put; ukloniti oznaku `qoe-intro` iz localStorage. Promjena jezika, linkovi unutar stranice (#cijena) i povratak iz keša pregledača nisu novo otvaranje. Ostalo ostaje: najviše 2 s, preskače se dodirom/tipkom, na sporoj mreži se preskače, nema je bez JavaScript-a, uz smanjeno kretanje, na meniju gosta ni u panelima.
- Telefon u „Kako funkcioniše“ prelazi na sljedeći korak malo brže: oko 30% kraće nego sada (sa 3,6 s na oko 2,5 s), i prelaz srazmjerno brži. Klik na korak i dalje zaustavlja smjenu. Animacija restorana ostaje ista.
- AS-196 test zamijeniti testom AS-209 uz napomenu o povlačenju.

## Definition of done
- Test sa ID-em u imenu za svaku izmjenu; ostali testovi koji su oslanjali na `qoe-intro` usklađeni; pun npm test, lint, typecheck, CI zeleni; objavljeno i provjereno u pregledniku na produkciji (dva otvaranja zaredom).
