# F047: Dodatne porudžbine i „moje porudžbine“

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F046

## Assertion IDs covered
- AS-110: Nakon slanja gost može dodati nove proizvode i poslati dodatnu porudžbinu za isti sto.
- AS-113: Gost vidi samo porudžbine poslate sa svog uređaja, ne porudžbine drugih gostiju.
- AS-060: Gost ne može pročitati porudžbine drugih gostiju, ni direktnim pozivom baze.

## Draft scope
- Nasumični token uređaja gosta u localStorage
- Gost čita samo porudžbine sa svojim tokenom (preko serverske funkcije)
- Nakon slanja može odmah poručiti ponovo

## Files (approximate)
src/lib/guest/device.ts, src/components/guest/my-orders.tsx

## Notes for clarification
- MCP at run: none
