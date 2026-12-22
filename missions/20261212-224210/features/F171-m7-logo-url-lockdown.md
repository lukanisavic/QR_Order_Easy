# F171: Zaključati venues.logo_url na sopstveni Storage (M7 scr. FU-3)

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 30 minutes
**Depends on:** F170

## Assertion IDs covered
- AS-156

## Izvor
M7 scrutiny (milestones/M7-scrutiny.md), FU-3. Pročitaj i red(ove) tvrdnji u tabeli Assertions.

## Scope (iz izvještaja)
**FU-3 — Lock down `venues.logo_url` (AS-156).** Stop owners from writing arbitrary URLs through direct PostgREST updates. Add a DB CHECK or guard-trigger condition: logo_url must be null or start with the project's venue-images public URL prefix and match the path `<venue_id>/logo/<uuid>.(jpg|png|webp)`. Alternatively, add logo_url to venues_guard and write it only through a SECURITY DEFINER function the confirm action calls. Add a live test: an owner's direct `update venues set logo_url='https://evil.example/x.png'` is rejected, while the normal upload flow still works.

## Clarified implementation (naslijeđeno)
Vidi handoffe F063–F104 za ovaj dio, F067-handoff (dnevne tabele, stats_counted_at), clarifications/FUNKCIONALNE-ODLUKE.md. Migracije samo nove, primijeniti uživo kroz MCP i provjeriti.

## Definition of done
- Testovi sa ID-jevima tvrdnji u imenu; uklanjanje popravke mora oboriti test (dokaži privremenim vraćanjem).
- Pun npm test (grane ≥90%), tsc, eslint, CI verify i e2e zeleni; bez zaostalih test podataka u živoj bazi.
