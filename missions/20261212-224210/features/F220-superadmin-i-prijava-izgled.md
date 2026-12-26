# F220: Superadmin, prijava i pomoćne stranice: novi izgled

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F219
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M3 feature-a)

## Assertion IDs covered
- AS-207, AS-192

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Vlasnik.dc.html`, `design/Logo.dc.html`.

Superadmin panel, prijava, registracija, na čekanju, odbijen, isključen, nalog, 404 i stranice grešaka u istom stilu. Ukloniti ostatke tamne teme i nekorištene stilove.

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.

## Dodatak (F210)
Tema `.theme-brand` mora obuhvatiti i portale (dijalozi, padajući meniji) i `Toaster`; dugmad najmanje 44 px. Vidi „Notes for the next worker“ u handoffs/F210-handoff.md.

## Dodatak (F211)
Stranica `/iskljucen` više ne nudi Viber (odluka korisnika o kontaktu); ostali kanali ostaju, test AS-039 uskladiti, `viberLink` ukloniti ako se više ne koristi.

## Dodatak (F219)
- Dugme X u dijalozima: pristupačno ime na jeziku panela, ne engleski „Close“.
- „Choose File“ (slika kategorije, logo) zamijeniti sopstvenim prevedenim dugmetom; tastatura i čitač ekrana rade.
- Podešavanja: primjer u polju za boju i prva ponuđena narandžasta odgovaraju podrazumijevanoj narandžastoj menija, ne staroj #f97316 (sačuvane boje lokala se ne mijenjaju).
- Proizvodi: izbor kategorije i spisak pokazuju grupu (Piće/Hrana).
- Kad su svi paneli svijetli: svijetla tema na `body` od prvog prikaza, bez tamnog bljeska; ukloniti tamnu temu i test AS_020 za Toaster uskladiti.
