# F169: Broj porudžbina za danas/sedmicu/mjesec broji primljene porudžbine (M7 scr. FU-1)

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 45 minutes
**Depends on:** F104

## Assertion IDs covered
- AS-149
- AS-154

## Izvor
M7 scrutiny (milestones/M7-scrutiny.md), FU-1. Pročitaj i red(ove) tvrdnji u tabeli Assertions.

## Scope (iz izvještaja)
**FU-1 — "Today's orders" counts orders received today (AS-149, AS-154).** The owner's "today / this week / this month" counts and the home-page "Današnje porudžbine" card must include every order created in the period in Europe/Podgorica time, including ones still pending, accepted, preparing or ready. Either add the live count of non-finished orders created in the period to the daily_venue_stats total, or record `orders_count` at insert time bucketed by created_at. Avoid double counting when an order later completes. Decide and document whether rejected orders count. Add live tests: create 2 pending orders today and assert `today === 2` on both loadOwnerStats and loadHomeSummary. Serve an order created at 23:50 at 00:10 and assert which day it counts on. Remove the `if (r.ok)` and `if (own.ok)` guards in the AS-154 and AS-149 live tests so failures surface. Relabel the home serve-time card as "today".

## Clarified implementation (naslijeđeno)
Vidi handoffe F063–F104 za ovaj dio, F067-handoff (dnevne tabele, stats_counted_at), clarifications/FUNKCIONALNE-ODLUKE.md. Migracije samo nove, primijeniti uživo kroz MCP i provjeriti.

## Definition of done
- Testovi sa ID-jevima tvrdnji u imenu; uklanjanje popravke mora oboriti test (dokaži privremenim vraćanjem).
- Pun npm test (grane ≥90%), tsc, eslint, CI verify i e2e zeleni; bez zaostalih test podataka u živoj bazi.

## Odluka orkestratora (AUTONOMNA)
- „Broj porudžbina“ za period = porudžbine **primljene** (created_at) u tom periodu po Europe/Podgorica danu, **bez odbijenih** (usklađeno sa AS-152: odbijene se ne računaju u statistiku). Otvorene (pending/accepted/preparing/ready) se računaju odmah.
- Brojevi moraju preživjeti brisanje porudžbina posle 7 dana (F068): broj se upisuje u dnevnu tabelu pri prijemu (po danu created_at), a pri odbijanju se umanjuje za isti dan — idempotentno (bez duplog brojanja/umanjenja pri ponovljenom događaju). Prihod, najprodavaniji i vrijeme posluženja ostaju kako jesu (posluženo).
- Postojeće redove dopuni (backfill) iz porudžbina koje još postoje; u handoffu jasno napiši kako su stari dani obrađeni.
- Kartica „Prosječno vrijeme posluženja“ na početnoj neka jasno kaže „danas“.
