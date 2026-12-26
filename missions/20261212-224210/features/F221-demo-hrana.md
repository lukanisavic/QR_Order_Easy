# F221: Demo lokal: hrana

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F217, F214
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M9 feature-a)

## Assertion IDs covered
- AS-208, AS-164, AS-199

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Hrana.dc.html`.

Demo seed i živi Caffe Bar Demo dobijaju nekoliko kategorija hrane sa proizvodima, opisima i cijenama. Izričito dogovoreno sa korisnikom; SAMO dodavanje: postojeće kategorije, proizvodi, stolovi, porudžbine i zahtjevi se ne mijenjaju niti brišu. Prije i poslije zapisati brojeve redova.

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.

## Dodatak (F217)
Prazan ekran „Moje“: dugme „Poruči još“ kad još nema porudžbina zamijeniti sa „Pogledaj meni“ (ponašanje isto).
