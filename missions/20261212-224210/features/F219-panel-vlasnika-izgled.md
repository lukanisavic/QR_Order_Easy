# F219: Panel vlasnika: novi izgled

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F218, F214
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M7 feature-a)

## Assertion IDs covered
- AS-207, AS-192, AS-186

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Vlasnik.dc.html`.

Svih devet stavki navigacije i njihove stranice u stilu ekrana 9, i na telefonu upotrebljivo (375 px bez horizontalnog skrolovanja). Prikazivati samo podatke koje aplikacija stvarno ima.

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.

## Dodatak (F210)
Tema `.theme-brand` mora obuhvatiti i portale (dijalozi, padajući meniji) i `Toaster`; dugmad najmanje 44 px. Vidi „Notes for the next worker“ u handoffs/F210-handoff.md.
