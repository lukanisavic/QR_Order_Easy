# F170: Testovi: istekla proba ne gasi lokal (M7 scr. FU-2)

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 30 minutes
**Depends on:** F169

## Assertion IDs covered
- AS-160

## Izvor
M7 scrutiny (milestones/M7-scrutiny.md), FU-2. Pročitaj i red(ove) tvrdnji u tabeli Assertions.

## Scope (iz izvještaja)

## Clarified implementation (naslijeđeno)
Vidi handoffe F063–F104 za ovaj dio, F067-handoff (dnevne tabele, stats_counted_at), clarifications/FUNKCIONALNE-ODLUKE.md. Migracije samo nove, primijeniti uživo kroz MCP i provjeriti.

## Definition of done
- Testovi sa ID-jevima tvrdnji u imenu; uklanjanje popravke mora oboriti test (dokaži privremenim vraćanjem).
- Pun npm test (grane ≥90%), tsc, eslint, CI verify i e2e zeleni; bez zaostalih test podataka u živoj bazi.
