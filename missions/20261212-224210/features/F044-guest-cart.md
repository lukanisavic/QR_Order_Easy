# F044: Korpa: dodaj, količina, ukloni, čuvanje

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F043

## Assertion IDs covered
- AS-102: Gost može dodati proizvod u korpu i brojač korpe se odmah ažurira.
- AS-103: Gost može promijeniti količinu stavke u korpi.
- AS-104: Gost može ukloniti stavku iz korpe.
- AS-107: Sadržaj korpe ostaje sačuvan nakon osvježavanja stranice.

## Draft scope
- Stanje korpe po stolu u localStorage
- Brojač na dugmetu korpe

## Files (approximate)
src/components/guest/cart/*, src/lib/guest/cart.ts

## Notes for clarification
- MCP at run: none
