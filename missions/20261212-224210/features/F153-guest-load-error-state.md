# F153: Posebna poruka kad se meni ne učita (M5 scr. FU-6)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 20 minutes
**Depends on:** F152
**Follow-up of:** F040 (milestones/M5-scrutiny.md, 1. prolaz)

## Assertion IDs covered
- AS-087: Otvaranje adrese iz QR koda prikazuje meni tog lokala i naziv prepoznatog stola.
- AS-094: Adresa sa nepostojećim tokenom prikazuje stranicu „QR kod nije pronađen“.

## Problem
Greška baze gostu sa ispravnim kodom prikazuje „QR kod nije pronađen“. Detalji i linije koda: milestones/M5-scrutiny.md.

## Rješenje (odluka orkestratora)
- Stanje greške u GuestMenuState sa postojećim tekstom loadError i dugmetom za ponovni pokušaj.
- fetchGuestMenu umotati u React cache() (po zahtjevu; meni ostaje svjež između zahtjeva).
- Grešku prijaviti u Sentry bez podataka gosta.

## Clarified implementation
Naslijeđeno od F040 (clarifications/<ID>-clarification.md) i clarifications/FUNKCIONALNE-ODLUKE.md. Gdje se razlikuju, važi ovaj fajl. Ako se mijenja baza: samo nova migracija sortirana poslije svih postojećih, primijenjena live (Supabase MCP ili rezervni put iz mcp-registry.md).

## Definition of done
- Test sa simuliranom RPC greškom; nepostojeći kod i dalje prikazuje „nije pronađen“.
- lint, typecheck, `npm test` zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.
