# Handoff: F100 — Zabrana brisanja stola sa aktivnom porudžbinom

## Status
COMPLETE

## Assertions covered
AS-182: PASS — unit (action + logic), integration na živoj bazi (3 testa) i Playwright (desktop + pixel-7)

## Files changed
supabase/migrations/20261213200000_table_delete_guard.sql
src/lib/tables/tables.ts
src/app/panel/stolovi/actions.ts
src/lib/supabase/database.types.ts
messages/sr.json
messages/en.json
tests/unit/AS-182-table-delete-guard.test.ts
tests/unit/AS-082-tables-action.test.ts
tests/unit/AS-082-tables-logic.test.ts
tests/unit/AS-085-table-qr.test.tsx
tests/e2e/AS-182.spec.ts
missions/20261212-224210/handoffs/F100-handoff.md

## Commands run
`npm test` (0) — 98 files, 647 tests, coverage 94.25% stmts
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test tests/e2e/AS-182.spec.ts tests/e2e/AS-082.spec.ts` (0) — 4 passed
Supabase MCP apply_migration table_delete_guard (live project)

## Decisions made
- Server action (deleteTable) prvo broji porudžbine stola sa statusom ne u (served, rejected); ako > 0 vraća `hasActiveOrders` (poruka: „Sto ima aktivne porudžbine — prvo ih završite.“, toast), bez brisanja.
- Odbrana u dubini u bazi: BEFORE DELETE trigger na tables odbija brisanje (samo za prijavljene korisnike koji nisu superadmin; service role i kaskada brisanja lokala nisu blokirani).
- Istorija: orders.table_id je nullable, FK `on delete set null (table_id)`; dodata kolona orders.table_name (snimak pri unosu, osvježen pri brisanju stola). Završene/odbijene porudžbine preživljavaju brisanje stola (test + e2e). service_requests i dalje kaskadno.
- orders_guard izmijenjen: table_id se smije mijenjati samo u NULL (referencijalna akcija); ručno prebacivanje na drugi sto i dalje zabranjeno (test).
- database.types.ts ručno ažuriran (table_id nullable, table_name).
- Nema izmjene RLS politika; ci-rls-mutation.sh netaknut.

## Out-of-scope work needed
- Buduće ekrane istorije/statistike (F060/F067) treba da koriste orders.table_name kad je table_id null.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: soft/null pristup (set null + snimak naziva) umjesto soft delete, kako preporučuje napomena orkestratora.

## Notes for the next worker
Manual scenario: 1) kao vlasnik napravi sto i porudžbinu (pending), 2) pokušaj „Obriši“ -> toast sa porukom, sto ostaje, 3) posluži porudžbinu pa obriši sto -> sto nestaje, porudžbina ostaje sa table_name.
Supabase MCP korišten za primjenu migracije na živi projekat. CI (run 49170712440 na 60fec9e): verify i e2e success.
