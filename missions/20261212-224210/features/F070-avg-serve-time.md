# F070: Prosječno vrijeme do posluženja

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 30 minutes
**Depends on:** F067

## Assertion IDs covered
- AS-151: Vlasnik vidi prosječno vrijeme od slanja porudžbine do statusa Posluženo.
- AS-152: Odbijene porudžbine se ne računaju u prosječno vrijeme posluženja ni u najprodavanije proizvode.

## Draft scope
- Računanje od slanja do Posluženo
- Odbijene porudžbine se ne računaju
- Prikaz u minutama

## Files (approximate)
src/lib/stats/serve-time.ts

## Notes for clarification
- MCP at run: none
