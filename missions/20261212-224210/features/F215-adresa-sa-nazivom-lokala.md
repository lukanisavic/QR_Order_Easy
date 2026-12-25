# F215: Adresa menija sa nazivom lokala

**Milestone:** M10
**Estimated worker time:** 45 minutes
**Depends on:** F213
**Tag:** [CLARIFIED-AUTO] (razjašnjeno razgovorom sa korisnikom i odobrenim ekranima; nasljeđuje i clarification-e M5 feature-a)

## Assertion IDs covered
- AS-205, AS-085, AS-086, AS-087, AS-089, AS-092, AS-093, AS-094, AS-167

## Clarified implementation
Pročitati prvo: `missions/20261212-224210/design-decisions.md` („Dopune“ imaju prednost), `missions/20261212-224210/design/README.md` i ekrane: `design/Main.dc.html`.

Ruta /<naziv-lokala>/<kod-stola>; naziv se izvodi iz imena lokala (č,ć→c, š→s, ž→z, đ→dj, ostalo crtica), bez kolone u bazi. Lokal i sto određuje SAMO kod; pogrešan ili stari naziv i dalje otvara pravi meni. Naziv koji se poklapa sa rutom aplikacije dobija dodatak. /m/<kod> radi zauvijek. Novi QR/PNG/PDF koriste novu adresu. Provjeriti proxy.ts, i18n config/request, sentry-scrub (kod stola se mora čistiti i iz nove adrese), CSP, keš, kolačić uređaja i korpu (gost sa stare i nove adrese ima istu korpu i porudžbine). Nepostojeće stranice i dalje daju 404.

## Definition of done
- Izgled odgovara odobrenim ekranima; provjereno stvarnim snimcima ekrana na 375, 768 i 1280 px (sačuvati u handoffs/evidence) i pogledano, ne samo testirano.
- Tekst ima kontrast najmanje 4,5:1, dugmad najmanje 44 px, radi tastatura i vidljiv fokus, bez horizontalnog skrolovanja na 375 px.
- Svaka nova tvrdnja ima test sa ID-em u imenu. Postojeći testovi se mijenjaju samo gdje se izgled namjerno promijenio (navesti ih u handoff-u); provjere ponašanja se ne slabe.
- Pun npm test (pragovi 90), lint, typecheck i CI (verify + e2e) zeleni; objavljeno na produkciji i provjereno.
- Porudžbine i zahtjevi u Caffe Bar Demo netaknuti; obrisani samo sopstveni test podaci; bez stvarne e-pošte.
