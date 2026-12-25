# F212: Početna stranica: animacije

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F211
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M8 feature-a)

## Assertion IDs covered
- AS-195, AS-196, AS-197, AS-005, AS-021, AS-022

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Pocetna.dc.html`, `design/Ucitavanje.dc.html`.

Animacija lokala (stolovi mašu → svi poručili, dugmad Prije / Sa QR Order Easy), telefon sa četiri koraka, animacija učitavanja (jednom po posjetiocu, ≤2 s, ne blokira sadržaj ni bez JavaScript-a). prefers-reduced-motion. Animacije staju kad nisu na ekranu. Bez novih biblioteka ako CSS/SVG dovoljan. LCP početne se ne smije pogoršati (izmjeriti prije/poslije).

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.
