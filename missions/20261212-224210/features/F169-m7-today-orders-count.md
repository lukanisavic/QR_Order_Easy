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
