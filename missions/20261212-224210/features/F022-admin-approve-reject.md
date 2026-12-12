# F022: Odobravanje i odbijanje lokala

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 30 minutes
**Depends on:** F021

## Assertion IDs covered
- AS-043: Kada superadmin odobri lokal, vlasnik tog lokala dobija pristup panelu.
- AS-044: Odobrenjem lokala počinje probni period od 30 dana od dana odobrenja.
- AS-045: Superadmin može odbiti zahtjev na čekanju; odbijeni vlasnik se ne može prijaviti u panel.

## Draft scope
- Dugme Odobri: status proba, proba do = danas + 30 dana
- Dugme Odbij sa potvrdom

## Files (approximate)
src/app/admin/lokali/[id]/actions.ts

## Notes for clarification
- MCP at run: none
