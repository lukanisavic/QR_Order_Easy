# F211: Početna stranica: novi izgled

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F210
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M8 feature-a)

## Assertion IDs covered
- AS-191, AS-193, AS-194, AS-001, AS-002, AS-003, AS-004, AS-006, AS-007, AS-008, AS-009, AS-010, AS-011, AS-012, AS-013, AS-014, AS-017, AS-018, AS-022, AS-189

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Pocetna.dc.html`, `design/Logo.dc.html`.

Sve sekcije početne po ekranu 5: ljepljivo zaglavlje sa jednim dugmetom jezika i menijem na telefonu, prvi ekran, Šta dobijate, cijena, pitanja, kontakt, podnožje. Kontakt: mejl, poziv, Instagram, WhatsApp kao ikonice; Viber ukloniti (i test AS-019 povući uz napomenu). Svi tekstovi kroz next-intl na oba jezika. Prikaz telefona i panela na početnoj su lagane statične komponente sa izmišljenim podacima, ne pravi podaci.

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.
