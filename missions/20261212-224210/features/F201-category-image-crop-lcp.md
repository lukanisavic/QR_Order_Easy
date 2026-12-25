# F201: Isijecanje slike kategorije pri otpremanju — pouzdan LCP < 3 s (follow-up F198)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F198 (PARTIAL; ovaj feature ga zatvara)
**Tag:** [CLARIFIED-AUTO] (nasljeđuje F198 / F089 clarification)

## Assertion IDs covered
- AS-119

## Scope
1. Implementirati SUGGESTED FOLLOWUP iz `missions/20261212-224210/handoffs/F198-handoff.md` (Blockers): centralno isijecanje slike KATEGORIJE na 2:1 prije WebP kompresije (vlasnik i superadmin). Logo i slike proizvoda (ako postoje) ostaju nepromijenjeni.
2. Prije izmjene pronaći sva mjesta gdje se slika kategorije prikazuje (gost, vlasnik, superadmin, pregled prije otpremanja) i provjeriti da isijecanje nigdje ne odsijeca dio koji se sada vidi. Ako negdje odsijeca, izabrati omjer koji to ne radi i zapisati zašto.
3. Perf test koristi stvarnu funkciju kompresije/isijecanja, sa uspravnim izvorom kao najtežim slučajem.
4. Jedan uzorak od 23276 ms na produkciji (F198) nema objašnjenje. Mjerenja na produkciji snimaju vrijeme svakog zahtjeva, da se eventualno ponavljanje može objasniti. Ako se ne ponovi, tako i napisati.

## Definition of done
- Testovi sa AS-119 u imenu; puni npm test (pragovi 90), lint, typecheck zeleni; CI (verify + e2e) zelen na SHA.
- Poslije objave: najmanje 8 hladnih mjerenja na produkciji sa svježe otpremljenim slikama i najmanje 8 na demo lokalu, SVI uzorci zapisani u handoff, svi ispod 3000 ms. Ako nisu, Status PARTIAL sa stvarnim brojevima.
- Budžet, usporenje mreže i postojeći testovi se ne slabe; mjerenja se ne ponavljaju dok ne prođu.
- Živa baza i Storage čisti (samo Caffe Bar Demo + 3 naloga).
