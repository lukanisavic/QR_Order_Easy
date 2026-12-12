# F040: Otvaranje menija preko QR tokena

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F035, F038

## Assertion IDs covered
- AS-087: Otvaranje adrese iz QR koda prikazuje meni tog lokala i naziv prepoznatog stola.
- AS-094: Adresa sa nepostojećim tokenom prikazuje stranicu „QR kod nije pronađen“.
- AS-097: Gost otvara meni u browseru bez instalacije aplikacije i bez naloga.
- AS-047: Meni isključenog lokala gostu prikazuje poruku da poručivanje trenutno nije dostupno i ne dozvoljava slanje porudžbine.
- AS-092: Vlasnik može deaktivirati QR kod stola; otvaranje te adrese prikazuje poruku da kod nije aktivan i ne dozvoljava poručivanje.
- AS-116: Sav tekst interfejsa menija za gosta (npr. „Korpa“, „Poruči“) je na srpskom.
- AS-117: Meni za gosta nema prekidač jezika.

## Draft scope
- Ruta /m/[token] pronalazi lokal i sto
- Poruke: kod nije pronađen / kod nije aktivan / poručivanje trenutno nije dostupno (isključen lokal)
- Bez prijave i bez instalacije
- Sav tekst menija gosta na srpskom, bez prekidača jezika

## Files (approximate)
src/app/m/[token]/page.tsx, src/lib/guest/resolve.ts

## Notes for clarification
- MCP at run: none
