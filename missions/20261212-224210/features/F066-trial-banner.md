# F066: Preostali dani probe i upozorenje

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 15 minutes
**Depends on:** F027, F022

## Assertion IDs covered
- AS-158: Vlasnik u panelu vidi broj preostalih dana probe.
- AS-159: Od 7 dana prije isteka probe vlasnik u panelu vidi upozorenje da proba ističe.
- AS-160: Istek probe ne isključuje lokal automatski; lokal radi dok ga superadmin ne isključi.

## Draft scope
- Prikaz preostalih dana u panelu
- Upozorenje od 7 dana prije isteka
- Nema automatskog isključivanja

## Files (approximate)
src/components/panel/trial-banner.tsx

## Notes for clarification
- MCP at run: none
