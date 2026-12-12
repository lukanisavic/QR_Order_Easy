# F088: E2E: registracija, odobrenje, isključivanje

**Milestone:** M9 — Završno: demo, testovi, brzina, objava
**Estimated worker time:** 45 minutes
**Depends on:** F023, F013

## Assertion IDs covered
- AS-043: Kada superadmin odobri lokal, vlasnik tog lokala dobija pristup panelu.
- AS-047: Meni isključenog lokala gostu prikazuje poruku da poručivanje trenutno nije dostupno i ne dozvoljava slanje porudžbine.
- AS-092: Vlasnik može deaktivirati QR kod stola; otvaranje te adrese prikazuje poruku da kod nije aktivan i ne dozvoljava poručivanje.

## Draft scope
- Registracija → na čekanju → odobrenje → panel
- Isključen lokal: meni ne prima porudžbine
- Deaktiviran QR

## Files (approximate)
tests/e2e/admin.spec.ts

## Notes for clarification
- MCP at run: none
