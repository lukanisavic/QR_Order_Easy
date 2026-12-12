# F032: Proizvodi: dodaj, izmijeni, obriši

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 45 minutes
**Depends on:** F028

## Assertion IDs covered
- AS-070: Vlasnik može dodati proizvod sa nazivom, opcionim opisom, cijenom i kategorijom.
- AS-071: Cijena proizvoda mora biti pozitivan broj sa najviše dvije decimale; drugačiji unos se odbija.
- AS-073: Vlasnik može trajno obrisati proizvod.
- AS-076: Cijene se svuda prikazuju u eurima u formatu „3,50 €“.

## Draft scope
- Lista proizvoda po kategorijama
- Forma: naziv, opis, cijena, kategorija (zod)
- Format cijene „3,50 €“ (pomoćna funkcija)
- Trajno brisanje uz potvrdu

## Files (approximate)
src/app/panel/proizvodi/*, src/lib/format/price.ts

## Notes for clarification
- MCP at run: none
