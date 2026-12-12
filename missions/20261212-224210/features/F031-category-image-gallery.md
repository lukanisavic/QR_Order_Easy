# F031: Ugrađena galerija slika kategorija

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 45 minutes
**Depends on:** F028

## Assertion IDs covered
- AS-068: Vlasnik može izabrati sliku kategorije iz ugrađene galerije slika.
- AS-170: Slike u ugrađenoj galeriji kategorija su slobodne za komercijalnu upotrebu, a izvor svake slike je zapisan.

## Draft scope
- Pronaći na internetu slobodne slike (npr. Unsplash/Pexels licenca) za tipične kategorije: kafa, sokovi, pivo, kokteli, doručak, sendviči, pice, salate, deserti, glavna jela…
- Slike optimizovane (WebP) u public/galerija
- Fajl sa izvorom i licencom svake slike
- Izbor slike iz galerije u dijalogu kategorije

## Files (approximate)
public/galerija/*, public/galerija/IZVORI.md, src/components/panel/gallery-picker.tsx

## Notes for clarification
- MCP at run: none
