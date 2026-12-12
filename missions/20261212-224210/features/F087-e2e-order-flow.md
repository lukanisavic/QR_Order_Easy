# F087: E2E: gost → osoblje → posluženo

**Milestone:** M9 — Završno: demo, testovi, brzina, objava
**Estimated worker time:** 45 minutes
**Depends on:** F062, F048

## Assertion IDs covered
- AS-166: Automatski test kroz browser prolazi cijeli tok: gost poruči → zaposleni prihvati → status ide do Posluženo → gost vidi Posluženo.

## Draft scope
- Playwright test sa dva browser konteksta (gost i zaposleni)
- Provjera statusa uživo kod gosta

## Files (approximate)
tests/e2e/order-flow.spec.ts

## Notes for clarification
- MCP at run: none
