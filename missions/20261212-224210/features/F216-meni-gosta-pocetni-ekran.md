# F216: Meni gosta: grupe i okrugle kategorije

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F214, F215
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M5 feature-a)

## Assertion IDs covered
- AS-199, AS-200, AS-201, AS-202, AS-203, AS-204, AS-098, AS-099, AS-101, AS-116, AS-117, AS-119

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Main.dc.html`, `design/Hrana.dc.html`.

Prvi ekran po ekranima 1 i 2: bež pozadina, logo, MENI, naziv, sto, dugmad Piće/Hrana, okrugle slike 3 u redu, traka na dnu. Boja teksta na boji lokala računa se radi kontrasta. Tačna veličina slika kroz `sizes`; prve slike prioritetne; LCP budžet se ne mijenja.

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.

## Dodatak (F210)
Tokeni `.theme-guest` postoje, ali nisu uključeni na meniju. F216 uključuje temu za cijeli meni, tako da ni ekrani koje sređuje F217 u međuvremenu ne ostanu nečitljivi. Vidi handoffs/F210-handoff.md.
