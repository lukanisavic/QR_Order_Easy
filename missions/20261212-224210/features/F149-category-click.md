# F149: Klik na kategoriju prikazuje njene proizvode (M5 scr. FU-2)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F156
**Follow-up of:** F042, F043 (milestones/M5-scrutiny.md, 1. prolaz)

## Assertion IDs covered
- AS-100: Klik na kategoriju prikazuje njene proizvode sa nazivom, opisom i cijenom.
- AS-099: Kategorije se gostu prikazuju kao kartice sa slikom.
- AS-101: Kategorija bez vidljivih proizvoda se ne prikazuje gostu.

## Problem
Kartice kategorija nemaju akciju na klik; svi proizvodi su uvijek izlistani (category-grid.tsx). AS-100 traži klik. Detalji i linije koda: milestones/M5-scrutiny.md.

## Rješenje (odluka orkestratora)
- Početni prikaz: kartice kategorija. Klik na karticu prikazuje samo proizvode te kategorije, uz jasno dugme za povratak na kategorije.
- Kartica je pravo dugme/link, dostupna tastaturom, vidljiv fokus.
- Dugme nazad u browseru vraća na kategorije; korpa ostaje netaknuta.
- Ažurirati postojeće testove koji očekuju stalno otvorenu listu.

## Clarified implementation
Naslijeđeno od F042, F043 (clarifications/<ID>-clarification.md) i clarifications/FUNKCIONALNE-ODLUKE.md. Gdje se razlikuju, važi ovaj fajl. Ako se mijenja baza: samo nova migracija sortirana poslije svih postojećih, primijenjena live (Supabase MCP ili rezervni put iz mcp-registry.md).

## Definition of done
- Unit i Playwright (desktop + pixel-7): klik na jednu kategoriju prikazuje samo njene proizvode sa nazivom, opisom i cijenom.
- lint, typecheck, `npm test` zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.
