# F059: Pregled stolova i automatsko oslobađanje

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F052, F058

## Assertion IDs covered
- AS-135: Panel osoblja ima pregled svih stolova sa oznakom koji stolovi imaju aktivne porudžbine ili pozive.
- AS-136: Sto se automatski prikazuje kao slobodan kada su sve njegove porudžbine poslužene ili odbijene i nema otvorenih poziva.

## Draft scope
- Mreža stolova: slobodan / aktivna porudžbina / poziv
- Sto je slobodan kada nema neposluženih porudžbina ni otvorenih poziva

## Files (approximate)
src/components/staff/tables-grid.tsx

## Notes for clarification
- MCP at run: none
