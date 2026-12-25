# Redizajn — dogovor sa korisnikom (2026-12-25)

_Izvor: korisnikov dokument „dizajn izmjene.docx“ (ne komituje se, repo je javan) i razgovor. Status: raspored dogovoren; ekrani se crtaju, ugradnja TEK kad korisnik odobri nacrtane ekrane._

## Početna stranica
- Boje kao payscan.me (svijetlosiva ~#EFF1F5 + tamnoplava ~#0E1726), naglasak narandžasta iz korisnikovog logoa. Ne crna pozadina.
- Korisnikov logo (QR + poklopac + „QR Order Easy“) ponovo nacrtan kao čist SVG (na slici je dio QR-a mutan).
- Animacija učitavanja: linije iscrtaju logo (ideja easyorder.hr); samo prva posjeta, do 2 s; ne na meniju gosta (AS-119).
- Zaglavlje stoji pri skrolanju: logo, Kako radi, Šta dobijate, Cijena, Pitanja, Kontakt, Prijava, Registracija, jedno dugme jezika (EN na srpskom, SR na engleskom).
- Originalna animacija lokala: puna terasa, stolovi mašu → svaki poruči telefonom → smiri se (spoj ideja payscan/easyorder, bez kopiranja njihove grafike).
- Animacija telefona: skeniraj → izaberi → poruči.
- Mejl, poziv, Instagram kao ikonice umjesto ispisanog teksta.

## Meni za gosta
- Svijetla bež pozadina sa blagim ukrasnim oblicima, tamnobraon slova. Vrh: logo lokala, „MENI“, naziv lokala, sto.
- Kategorije: okrugle slike, 3 u redu, natpis u boji lokala; bez slike → ikonica. Grupe PIĆE i HRANA na istom ekranu; vlasnik označava grupu kategorije; ako postoji samo jedna grupa, bez naslova grupa. Prazne kategorije se ne prikazuju (AS-101).
- Kategorija: uokviren spisak u istom stilu, bez slika; naziv (+ sitan opis) lijevo, cijena desno, puno dugme „Dodaj“ u boji lokala.
- Traka na dnu: Meni, Moje (porudžbine), Konobar, Plati, Korpa (istaknuta, sa brojem).
- Lokal mijenja samo boju (početna narandžasta) i logo.
- Adresa `/<naziv-lokala>/<kod-stola>`; kod stola ostaje; stari `/m/<token>` QR kodovi moraju i dalje raditi.
- Vlasniku ponuditi gotove prijedloge kategorija; demo lokalu dodati nekoliko jela.

## Konobar
- Bočna navigacija na računaru/tabletu, traka na dnu na telefonu.

## Posljedice za ugovor
- AS-020 (tamna tema) se povlači odlukom korisnika pri ugradnji i zamjenjuje novom tvrdnjom (tekst ostaje, kao AS-180). Nove tvrdnje dobijaju nove ID-eve poslije odobrenja ekrana.
