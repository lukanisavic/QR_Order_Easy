# F023: Isključivanje, uključivanje i „Aktivan (plaćen)“

**Milestone:** M3 — Superadmin panel
**Estimated worker time:** 30 minutes
**Depends on:** F022

## Assertion IDs covered
- AS-046: Superadmin može isključiti lokal sa plana, a svi podaci lokala ostaju sačuvani.
- AS-048: Nakon što superadmin ponovo uključi lokal, meni, stolovi i postojeći štampani QR kodovi rade kao prije.
- AS-049: Superadmin može označiti lokal kao „Aktivan (plaćen)“, što se prikazuje na kartici lokala.

## Draft scope
- Promjena statusa lokala: isključen / aktivan (plaćen) / proba
- Podaci se nikad ne brišu pri isključivanju

## Files (approximate)
src/app/admin/lokali/[id]/*

## Notes for clarification
- MCP at run: none
