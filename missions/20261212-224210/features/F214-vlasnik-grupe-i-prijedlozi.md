# F214: Vlasnik: grupa, prva grupa, prijedlozi kategorija

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F213
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M4 feature-a)

## Assertion IDs covered
- AS-198, AS-200, AS-206, AS-063, AS-066, AS-068

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Vlasnik.dc.html`, `design/Main.dc.html`.

Izbor grupe pri dodavanju/izmjeni kategorije (vlasnik i superadmin), izbor prve grupe u podešavanjima, prijedlozi kategorija iz design-decisions.md. Ispraviti galeriju: `pice.webp` je pizza (naziv u galeriji Pizze). Predjela i Žestoka pića nemaju sliku → ikonica, ne izmišljati fotografiju.

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.

## Dodatak (F207 FU)
Poslije izgubljenog odgovora pri otpremanju slike kategorije provjeriti čitanjem iz baze da li je slika ipak sačuvana (kao logo klijent), umjesto prikaza greške (AS-067).
