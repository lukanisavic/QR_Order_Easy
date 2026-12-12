# F035: Stabilan token i QR adresa stola

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F034

## Assertion IDs covered
- AS-085: Svaki sto ima jedinstven QR kod koji sadrži stabilan token.
- AS-086: Promjena naziva stola, cijena ili menija ne mijenja adresu u QR kodu.
- AS-096: QR kodovi se generišu unutar aplikacije, bez poziva spoljnog QR servisa.

## Draft scope
- Token se pravi jednom pri kreiranju stola (nasumičan, nepogodiv)
- Adresa: <sajt>/m/<token>
- QR se crta lokalno bibliotekom qrcode

## Files (approximate)
src/lib/qr/*, src/components/panel/table-qr.tsx

## Notes for clarification
- MCP at run: none
