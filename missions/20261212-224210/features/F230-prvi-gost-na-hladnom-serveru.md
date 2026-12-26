# F230: Prvi gost na hladnom serveru (F228 FU; M9 scrutiny 4. prolaz, FU-1)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F228
**Tag:** [CLARIFIED-AUTO] (nasljeđuje F228; bio [DEFERRED], ponovo otvoren jer je uzrok nov: čekanje servera, ne slike)

## Assertion IDs covered
- AS-119

## Scope
Prvi dio (4. prolaz) fajla `missions/20261212-224210/milestones/M9-scrutiny.md`: nalaz 1, eksperiment 3 i preporuka FU-1. Mjerenja i logovi: `handoffs/F228-handoff.md`, "Blockers".

## Definition of done
- Meni ne čeka provjeru prve slike, ili je čeka najviše oko 150 ms ukupno; slučaj sa obrisanom prvom slikom ostaje ispod 3000 ms (ne smije se vratiti staro ponašanje iz F203).
- Uzrok sporog prvog upita u bazu poslije objave ili pauze je izmjeren i objašnjen, i skraćen koliko se može iz koda i podešavanja u repou. Bez migracije na živoj bazi i bez plaćenih opcija na Vercelu ili Supabase-u; ako je potrebno nešto od toga, zapisati kao prijedlog za korisnika.
- Perf slučaj sa sporim prvim upitom u bazu.
- Najmanje 8 prvih gostiju na hladnom serveru na produkciji, uz dokaz da je server stvarno bio hladan; svi uzorci i `rpc`/`imageCheck` zapisani. Budžet i usporenje nepromijenjeni.
- Ako hladan start i dalje prelazi 3000 ms: PARTIAL, sa brojkama i jasnim izborom za korisnika.
- Pun npm test, lint, typecheck, CI, Perf i Deploy smoke zeleni; živa baza ista kao prije.
