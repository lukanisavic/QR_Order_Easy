# Funkcionalne odluke korisnika

_Zabilježeno: 2026-12-13. Korisnik je prihvatio sve tehničke preporuke („accept svaki dio“) i odgovorio na pitanja o ponašanju aplikacije. Ove odluke važe za SVE dijelove; radnik mora poštovati one koje se tiču njegovog dijela._

| # | Pitanje | Odluka | Tvrdnje | Tiče se dijelova |
|---|---------|--------|---------|------------------|
| 1 | Koliko dugo gost vidi svoje porudžbine | Porudžbine sa uređaja iz posljednja **4 sata** | AS-113, AS-171 | F047 guest-device-orders, F092 |
| 2 | Ponovni poziv konobara dok poziv nije riješen | Može ponovo tek **nakon 1 minute** (isto za zahtjev za plaćanje); do tada dugme pokazuje „Konobar je pozvan ✓“ | AS-114, AS-115, AS-172, AS-173 | guest-service-requests, F093 |
| 3 | Napomena | Napomena **uz svaku stavku** i **jedna opšta napomena** za cijelu porudžbinu (≤200 znakova) | AS-105, AS-174, AS-175 | guest-cart-notes, order-submit, staff-orders-realtime, F094 |
| 4 | Maks. količina jednog proizvoda | **20** | AS-176 | guest-cart, order-submit, F095 |
| 5 | Broj porudžbine | **Da**, „#12“, kreće od 1 svaki dan za svaki lokal (dan po Europe/Podgorica) | AS-177, AS-178 | schema-tables-orders (daily_number), order-submit, F096 |
| 6 | Odbijanje porudžbine | Zaposleni **uvijek kuca svoj tekst** razloga (bez gotovih razloga) | AS-130 | order-accept-reject |
| 7 | Zvuk za poziv/plaćanje | **Drugačiji zvuk** od nove porudžbine | AS-133, AS-179 | sound-alerts, staff-service-requests, F097 |
| 8 | Iznos kod zahtjeva za plaćanje | Prikazati **zbir posluženih porudžbina stola** od posljednjeg oslobađanja stola | AS-180 | staff-service-requests, F098 |
| 9 | Brisanje kategorije sa proizvodima | Brišu se i proizvodi, uz potvrdu koja navodi **koliko proizvoda** | AS-065, AS-181 | categories-crud, F099 |
| 10 | Brisanje stola sa aktivnom porudžbinom | **Nije dozvoljeno** dok se ne posluže/odbiju | AS-095, AS-182 | tables-crud, F100 |
| 11 | Stolova odjednom | Najviše **50** | AS-083, AS-183 | tables-crud, F101 |
| 12 | PDF za štampu | **4 kartice po A4**; svaka: logo lokala (ako postoji), naziv stola, tekst (podr. „Skeniraj i poruči“), QR | AS-090, AS-184, AS-185 | qr-pdf-export, F102 |
| 13 | Periodi najprodavanijih | **Danas, posljednjih 7 dana, ovaj mjesec, prošli mjesec** | AS-150, AS-186 | owner-stats-page, F103 |
| 14 | „Aktivan (plaćen)“ | Superadmin upisuje datum **„plaćeno do“**; prikazan na kartici; lokal ulazi u listu „ističe za 7 dana“; bez automatskog isključivanja | AS-049, AS-187, AS-188 | admin-plan-status, admin-trial-expiring, F104 |
| 15 | Demo lokal | Demo **samo za superadmina** (za prezentacije); **nema** dugmeta „Isprobaj meni“ na landingu. Naziv: „Caffe Bar Demo“, piće i hrana | AS-164 | demo-venue-seed |
| 16 | Kontakt forma | Polja: **ime, naziv lokala, telefon ili email, poruka** | AS-013, AS-189 | contact-form, F105 |

## Izmjena odluke 8 (2026-12-21, korisnik)
Odluka 8 se povlači. Korisnik: „neka samo stiže na glavni panel da sto želi da plati, ne mora da im stoji koliko jer oni imaju račune ispred sebe; i kad plate na šanku, ne stoji račun za sljedeće goste; ako opet poruče, opet kreće račun od 0.“
Zahtjev za plaćanje prikazuje samo sto i način (kartica/gotovina), **bez iznosa i bez broja neposluženih porudžbina**. Osoblje račune kuca ručno. AS-180 povučen, novi AS-190. Posao: F164.
