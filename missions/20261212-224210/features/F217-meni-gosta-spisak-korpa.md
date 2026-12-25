# F217: Meni gosta: spisak, korpa, Moje, Konobar, Plati

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F216
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M5 feature-a)

## Assertion IDs covered
- AS-100, AS-102, AS-103, AS-104, AS-105, AS-106, AS-107, AS-108, AS-109, AS-110, AS-111, AS-112, AS-113, AS-114, AS-115, AS-118, AS-120, AS-079, AS-202, AS-203

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Main.dc.html`, `design/Spisak.dc.html`, `design/Korpa.dc.html`.

Uokviren spisak bez slika sa nazivom, opisom, cijenom i dugmetom Dodaj; bez opisa red je niži; „trenutno nema“ jasno vidljivo. Korpa, Moje, Konobar i Plati u istom stilu; sve postojeće ponašanje i poruke ostaju.

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.

## Dodatak (F210)
Tokeni `.theme-guest` postoje, ali nisu uključeni na meniju. F216 uključuje temu za cijeli meni, tako da ni ekrani koje sređuje F217 u međuvremenu ne ostanu nečitljivi. Vidi handoffs/F210-handoff.md.
