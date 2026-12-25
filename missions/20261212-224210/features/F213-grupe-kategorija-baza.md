# F213: Baza: grupe Piće/Hrana i prva grupa

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F210
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M4 feature-a)

## Assertion IDs covered
- AS-198, AS-200, AS-199, AS-081

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Main.dc.html`.

Aditivna migracija: grupa kategorije (pice|hrana, obavezna, postojeće kategorije razvrstati po nazivu; nejasne → pice, zapisati u handoff) i izbor prve grupe lokala (podrazumijevano pice); RLS/grant provjere kao za postojeće kolone; get_guest_menu vraća oba podatka uz zadržavanje svih postojećih polja; tipovi. Stari kod mora raditi sa novom bazom tokom objave. Postojeće porudžbine se ne diraju. Korisnik je izričito odobrio potrebne Supabase izmjene (run-log 2026-12-25); migracija aditivna i primijenjena jednom.

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.
