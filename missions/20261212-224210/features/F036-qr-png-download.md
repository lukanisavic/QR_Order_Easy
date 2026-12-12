# F036: Preuzimanje QR koda kao PNG

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 15 minutes
**Depends on:** F035

## Assertion IDs covered
- AS-088: Vlasnik može preuzeti QR kod jednog stola kao PNG sliku.
- AS-089: Preuzeti PNG sadrži QR kod koji se dekodira u ispravnu adresu tog stola.

## Draft scope
- Dugme „Preuzmi PNG“ po stolu
- Test: dekodiran PNG daje ispravnu adresu

## Files (approximate)
src/components/panel/table-qr.tsx, tests/unit/qr.test.ts

## Notes for clarification
- MCP at run: none
