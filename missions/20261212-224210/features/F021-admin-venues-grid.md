# F021: Kartice svih lokala i pretraga

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 30 minutes
**Depends on:** F020

## Assertion IDs covered
- AS-041: Superadmin vidi sve lokale kao kartice sa nazivom, statusom i datumom isteka probe.
- AS-042: Lokali koji čekaju odobrenje su izdvojeni i vidno označeni.
- AS-056: Superadmin može pretražiti lokale po nazivu.

## Draft scope
- Mreža kartica: naziv, status, datum isteka probe
- Izdvojena sekcija „Na čekanju“
- Pretraga po nazivu

## Files (approximate)
src/app/admin/page.tsx, src/components/admin/venue-card.tsx

## Notes for clarification
- MCP at run: none
