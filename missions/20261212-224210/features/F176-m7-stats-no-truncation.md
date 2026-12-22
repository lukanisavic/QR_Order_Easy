# F176: Statistika bez odsijecanja na 1000 redova (M7 scr.2 FU-7)

**Milestone:** M7
**Estimated worker time:** 30 minutes
**Depends on:** F175
**Tag:** [CLARIFIED-AUTO] (M7 scrutiny pass 2, FU-7; nasljeđuje clarification roditeljskih feature-a)

## Assertion IDs covered
- AS-150, AS-153

## Scope (iz milestones/M7-scrutiny.md, FU-7)
**FU-7: Best-seller and chart reads must not truncate at 1000 rows (AS-150, AS-153).**
- `fetchProductStats` and `fetchVenueStats` must return complete results for any period. Either aggregate in SQL (an RPC or view returning per-product totals for a range, under the same RLS rules), or page with `.range()` until the rows run out.
- Add a live test that seeds more than 1000 `daily_product_stats` rows for one venue through real served orders (or a service-role fixture) within one month. Assert the top 10 includes a product sold only on the last day of the range.


## Odluka orkestratora (AUTONOMNA)
Preferirati agregaciju u SQL-u (RPC/view pod istim RLS pravilima, security invoker) umjesto straničenja.

## Definition of done
- Sve stavke iz Scope urađene, testovi sa ID-jevima tvrdnji, dokaz da novi testovi padaju bez popravke, live migracije = tačno jedan unos po repo fajlu, puni suite + CI zeleni, bez zaostalih test podataka.
