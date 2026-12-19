# F152: Tačne poruke za poziv i plaćanje (M5 scr. FU-5)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F151
**Follow-up of:** F049, F093, F146 (milestones/M5-scrutiny.md, 1. prolaz)

## Assertion IDs covered
- AS-113: Gost vidi samo porudžbine poslate sa svog uređaja, ne porudžbine drugih gostiju.
- AS-114: Gost ima dugme „Pozovi konobara“ koje šalje zahtjev osoblju.
- AS-115: Gost ima opciju „Želim da platim“ sa izborom kartica ili keš, koja šalje zahtjev osoblju.
- AS-172: Nakon poziva konobara, gost može ponovo pozvati konobara tek nakon 1 minute; do tada dugme pokazuje da je konobar pozvan.
- AS-173: Nakon zahtjeva za plaćanje, gost može ponovo poslati zahtjev za plaćanje tek nakon 1 minute.

## Problem
Odbijen zahtjev za keš prikazuje „Zahtjev za plaćanje je poslat ✓“, a osoblje vidi samo karticu. Kad je skladište browsera blokirano, token uređaja se ne čuva. Detalji i linije koda: milestones/M5-scrutiny.md.

## Rješenje (odluka orkestratora)
- Na cooldown reći da je zahtjev za plaćanje već poslat i kad se može ponovo; neposlatu metodu ne označavati kao poslatu.
- Staru potvrdu obrisati pri svakom slanju.
- Jedan token uređaja u memoriji kad je storage blokiran.
- Popraviti trku u cooldown e2e testu (dugmad nestaju pri odbijanju).

## Clarified implementation
Naslijeđeno od F049, F093, F146 (clarifications/<ID>-clarification.md) i clarifications/FUNKCIONALNE-ODLUKE.md. Gdje se razlikuju, važi ovaj fajl. Ako se mijenja baza: samo nova migracija sortirana poslije svih postojećih, primijenjena live (Supabase MCP ili rezervni put iz mcp-registry.md).

## Definition of done
- Testovi: pay_cash vraća cooldown; kartica + keš istovremeno; blokiran storage.
- lint, typecheck, `npm test` zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.
