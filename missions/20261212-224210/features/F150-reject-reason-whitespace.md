# F150: Razlog odbijanja ne može biti samo praznina (M5 scr. FU-3)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F149
**Follow-up of:** F050 (milestones/M5-scrutiny.md, 1. prolaz)

## Assertion IDs covered
- AS-130: Zaposleni može odbiti porudžbinu samo uz unesen razlog.
- AS-139: Vlasnik vidi koji zaposleni je prihvatio, a koji poslužio porudžbinu.

## Problem
`btrim(x)` uklanja samo razmake, pa razlog od samih tabova/novih redova prolazi (20261217140000_order_status_rules.sql). Nalaz je iz čitanja koda; prvo ga potvrditi testom na živoj bazi. Detalji i linije koda: milestones/M5-scrutiny.md.

## Rješenje (odluka orkestratora)
- Nova migracija: odbiti razlog bez ijednog vidljivog znaka i skratiti sve praznine, i u triggeru i u set_order_status (tab, novi red, NBSP).
- Klijent ne smije sam postaviti accepted_by_name/served_by_name pri INSERT-u.

## Clarified implementation
Naslijeđeno od F050 (clarifications/<ID>-clarification.md) i clarifications/FUNKCIONALNE-ODLUKE.md. Gdje se razlikuju, važi ovaj fajl. Ako se mijenja baza: samo nova migracija sortirana poslije svih postojećih, primijenjena live (Supabase MCP ili rezervni put iz mcp-registry.md).

## Definition of done
- Živi testovi za svaku vrstu praznine kroz RPC i direktan UPDATE; ispravan razlog i dalje prolazi.
- lint, typecheck, `npm test` zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.
