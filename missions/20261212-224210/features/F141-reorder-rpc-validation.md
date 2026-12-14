# F141: Redosljed kategorija: provjere unutar RPC funkcije (M4 scrutiny 2. prolaz, follow-up #2)

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F140
**Follow-up of:** F029 (missions/20261212-224210/milestones/M4-scrutiny.md — izvještaj 2. prolaza, follow-up #2)

## Assertion IDs covered
- AS-066

## Follow-up scope (from M4-scrutiny.md, 2. prolaz)
Implementirati follow-up #2 iz `missions/20261212-224210/milestones/M4-scrutiny.md` (sekcija „Recommended follow-up features“ i redovi tabele za navedene tvrdnje) u cjelosti.

reorder_categories sam provjerava: zaključavanje redova lokala, odbija djelimičnu listu, duplikate i id-jeve drugog lokala, RAISE (rollback) kad se broj redova ne poklapa. Ostaje SECURITY INVOKER (RLS važi). Nova migracija primijenjena i na živu bazu (Supabase MCP). Live test: djelimična, duplikat, tuđi lokal, ispravna lista.

## Clarified implementation
Naslijeđeno od F029 (features/F029-*.md, sekcija „Clarified implementation“, i clarifications/F029-clarification.md).

## Definition of done
Naslijeđeno od F029, plus: tvrdnje koje su u M4-scrutiny.md (2. prolaz) bile FAIL sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba.
