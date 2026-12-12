# F043: Lista proizvoda kategorije

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F042

## Assertion IDs covered
- AS-100: Klik na kategoriju prikazuje njene proizvode sa nazivom, opisom i cijenom.
- AS-079: Zaposleni može označiti proizvod kao „trenutno nema“; gost ga vidi kao nedostupan i ne može ga dodati u korpu.
- AS-076: Cijene se svuda prikazuju u eurima u formatu „3,50 €“.

## Draft scope
- Naziv, opis, cijena
- Proizvod koji „trenutno nema“ prikazan kao nedostupan, bez dugmeta za dodavanje

## Files (approximate)
src/components/guest/product-list.tsx

## Notes for clarification
- MCP at run: none
