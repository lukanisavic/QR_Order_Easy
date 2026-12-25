# F210: Zajednički stil, font i SVG logo

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F208
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M8 feature-a)

## Assertion IDs covered
- AS-192, AS-021

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Main.dc.html`, `design/Logo.dc.html`, `design/Pocetna.dc.html`.

Tokeni boja (svijetlosiva #EFF1F5, tamnoplava #0E1726, narandžasta #F2A01E, bijela kartica, ivice) u globals.css za landing i panele; font Outfit kao lokalni fajl (kao postojeći inter-sr: podskup sa čćžšđ i €, licenca u fonts/README.md, bez poziva ka Google-u); komponenta `Logo` (svijetla/tamna varijanta, veličina) iz Logo.dc.html i favicon iz istog znaka. Meni gosta dobija svoje tokene (bež/braon) bez promjene rasporeda. Postojeći ekrani moraju ostati čitljivi do sljedećih feature-a.

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.

## Dodatak orkestratora
- Nova svijetla tema je posebna klasa (npr. `.theme-brand`); stranice se NE prebacuju na nju ovdje, nego u F211 (početna), F218 (osoblje), F219 (vlasnik), F220 (admin, prijava, ostalo). Tako nijedan ekran nije napola prebačen. AS-191 zato pripada F211.
- Vidljivo u F210: novi logo umjesto natpisa u zaglavljima početne i sva tri panela (tamna varijanta na tamnoj pozadini), favicon i font Outfit.
- Font na meniju gosta: Outfit samo ako LCP mjerenje (Perf posao) ostane u budžetu; mjere i zaključak u handoff.
