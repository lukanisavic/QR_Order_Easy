# F061: „Trenutno nema“ za zaposlene

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F051, F032

## Assertion IDs covered
- AS-079: Zaposleni može označiti proizvod kao „trenutno nema“; gost ga vidi kao nedostupan i ne može ga dodati u korpu.
- AS-080: Zaposleni može vratiti proizvod u dostupne.
- AS-081: Zaposleni ne može promijeniti cijenu, naziv ni kategoriju proizvoda, niti obrisati proizvod, ni direktnim pozivom baze.

## Draft scope
- Lista proizvoda sa prekidačem dostupnosti
- Server dozvoljava zaposlenom samo ovo polje

## Files (approximate)
src/app/osoblje/proizvodi/page.tsx

## Notes for clarification
- MCP at run: none
