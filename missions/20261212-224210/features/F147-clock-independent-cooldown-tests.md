# F147: Testovi cooldown-a nezavisni od sata računara (M5 scr. FU-9)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F146
**Follow-up of:** F093, F146 (milestones/M5-scrutiny.md, 1. prolaz)

## Assertion IDs covered
- AS-114: Gost ima dugme „Pozovi konobara“ koje šalje zahtjev osoblju.
- AS-115: Gost ima opciju „Želim da platim“ sa izborom kartica ili keš, koja šalje zahtjev osoblju.
- AS-172: Nakon poziva konobara, gost može ponovo pozvati konobara tek nakon 1 minute; do tada dugme pokazuje da je konobar pozvan.
- AS-173: Nakon zahtjeva za plaćanje, gost može ponovo poslati zahtjev za plaćanje tek nakon 1 minute.

## Problem
Živi testovi AS-114/115/172/173 vraćaju redove u prošlost pomoću Date.now() ovog računara, koji žuri oko 2 s u odnosu na bazu, uz marginu od 1 s. Zato `npm test` lokalno pada (5 testova), a u CI prolazi. Detalji i linije koda: milestones/M5-scrutiny.md.

## Rješenje (odluka orkestratora)
- Vrijeme starenja računati iz created_at samog reda ili iz vremena baze, nikad iz lokalnog Date.now().
- Svaki test nezavisan od prethodnog (sopstveni sto/uređaj ili čišćenje).
- Samo testovi; ponašanje aplikacije i granica od 60 s se ne mijenjaju. Ne slabiti tvrdnje testova.

## Clarified implementation
Naslijeđeno od F093, F146 (clarifications/<ID>-clarification.md) i clarifications/FUNKCIONALNE-ODLUKE.md. Gdje se razlikuju, važi ovaj fajl. Ako se mijenja baza: samo nova migracija sortirana poslije svih postojećih, primijenjena live (Supabase MCP ili rezervni put iz mcp-registry.md).

## Definition of done
- Cijeli `npm test` prolazi lokalno (exit 0), 3 uzastopna pokretanja ova dva fajla zelena.
- lint, typecheck, `npm test` zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.
