# Otkrivanje — runda 1

_Zabilježeno: 2026-12-12T21:50:00Z_  _Odstupanja od podrazumijevanih pitanja: pitanja su prilagođena projektu (SaaS za QR naručivanje). Izostavljena su pitanja čiji je odgovor već u description.md: baza (Supabase/Postgres), plaćanja (nema plaćanja u aplikaciji), način rada (web app, Next.js SSR), višejezičnost menija (sr/en/ru/de), pretraga. Zamijenjena su pitanjima o broju lokala, ulogama, probi, čuvanju porudžbina, opcijama proizvoda, brendiranju, prevodu, pozivu konobara, kontaktu, domenu i zaštiti od lažnih porudžbina. Pitanja su na srpskom, po želji korisnika._

## A. Korisnici i pristup

**1. Koliko lokala očekuješ u prvoj godini?**
- (a) Manje od 10                                   ← izabrano
- (b) 10–50
- (c) 50–200
- (d) Više od 200

**2. Može li jedan vlasnik imati više lokala?**
- (a) Ne — jedan nalog = jedan lokal                ← izabrano
- (b) Da, više lokala pod jednim nalogom
- (c) Sada jedan, kasnije više
- (d) Da, ali svaki lokal se plaća posebno

**3. Koje uloge postoje unutar lokala?**
- (a) Samo vlasnik i zaposleni                      ← izabrano
- (b) Vlasnik, menadžer, zaposleni
- (c) Vlasnik, konobar, kuhinja/šank posebno
- (d) Vlasnik + zaposleni, uloge kasnije

**4. Kako novi lokal dobija nalog?**
- (a) Sam se registruje → potvrdi mail → ti odobriš
- (b) Ti ga kreiraš i pošalješ mu podatke
- (c) Oba načina moguća                             ← izabrano
- (d) Samo preko tvoje pozivnice

**5. Šta se desi kad istekne proba od 30 dana bez uplate?**
- (a) Lokal se automatski blokira
- (b) Samo upozorenje, ti ručno gasiš
- (c) Meni vidljiv, ali poručivanje se gasi
- (d) Upozorenje 7 dana ranije, pa automatska blokada
← custom: podsjetnik da ističe proba od 30 dana

## B. Podaci

**6. Koliko dugo se čuvaju stare porudžbine?**
- (a) Zauvijek
- (b) 1 godinu
- (c) 90 dana, poslije samo statistika
- (d) Vlasnik bira
← custom: 7 dana, poslije imamo statistiku nedeljnu, mjesečnu...

**7. Koliko brzo osoblje mora vidjeti novu porudžbinu?**
- (a) Odmah, 1–2 sekunde (uživo)                    ← izabrano
- (b) Do 10 sekundi je OK
- (c) Do 30 sekundi je OK
- (d) Nije bitno, može osvježavanje stranice

**8. Slike proizvoda i kategorija?**
- (a) Svaki proizvod ima sliku (vlasnik postavlja)
- (b) Slike samo za kategorije                      ← izabrano
- (c) Slike opcione i za kategorije i za proizvode
- (d) Bez slika, samo tekst

**9. Dodatne opcije proizvoda (veličina, dodaci)?**
- (a) Samo slobodna napomena                        ← izabrano
- (b) Napomena + ponuđene opcije bez doplate
- (c) Napomena + opcije sa doplatom (npr. +0,50 €)
- (d) Sada samo napomena, opcije kasnije

**10. Kada ukloniš lokal sa plana — podaci?**
- (a) Ostaju sačuvani, lokal je samo isključen      ← izabrano
- (b) Brišu se trajno
- (c) Čuvaju se 90 dana pa brišu
- (d) Ti biraš za svaki lokal

## C. Interfejs

**11. Na čemu se gradi izgled?**
- (a) Tailwind + shadcn/ui (preporuka)              ← izabrano
- (b) Potpuno ručno pisan CSS
- (c) MUI / Mantine
- (d) Ja ću dati gotov dizajn

**12. Na kom uređaju osoblje najčešće koristi panel?**
- (a) Telefon
- (b) Tablet na šanku
- (c) Računar / laptop
- (d) Svi podjednako                                ← izabrano

**13. Boje i tema?**
- (a) Narandžasto-tamna svuda
- (b) Landing tamni, paneli svijetli
- (c) Narandžasto-tamna + izbor svijetle teme
- (d) Landing tamni, meni gosta u bojama lokala     ← izabrano

**14. Koliko lokal može prilagoditi izgled svog menija?**
- (a) Logo + glavna boja                            ← izabrano
- (b) Samo logo i naziv
- (c) Isti izgled za sve lokale
- (d) Logo, boja i naslovna slika

**15. Pristupačnost (osobe sa invaliditetom)?**
- (a) Pune smjernice (WCAG AA)
- (b) Osnovno — kontrast i čitljivost
- (c) Najstrože (WCAG AAA)
- (d) Nije prioritet sada                           ← izabrano

## D. Integracije

**16. Kako se šalju mailovi (potvrda naloga, reset lozinke)?**
- (a) Ugrađeni Supabase mail
- (b) Resend (pouzdaniji, sa tvojim domenom)        ← izabrano
- (c) Supabase sada, Resend kasnije
- (d) Svejedno, ti izaberi

**17. Prevod menija na engleski, ruski, njemački?**
- (a) Vlasnik ručno upisuje prevode
- (b) Automatski AI prevod, vlasnik može ispraviti  ← izabrano
- (c) Prevodi se samo interfejs, meni ostaje na jeziku lokala
- (d) Automatski prevod bez ispravke

**18. Kako stižu „pozovi konobara“ i „želim da platim karticom/kešom“?**
- (a) Posebno obavještenje sa drugim zvukom
- (b) Kao stavka u listi porudžbina                 ← izabrano
- (c) Samo oznaka na stolu u pregledu stolova
- (d) Obavještenje + oznaka na stolu

**19. Praćenje posjeta landing stranice?**
- (a) Bez praćenja                                  ← izabrano
- (b) Vercel Analytics
- (c) Google Analytics
- (d) Plausible / PostHog

**20. Kontakt na landing stranici?**
- (a) Forma koja ti šalje mail
- (b) Samo telefon, mail, Instagram
- (c) Forma + linkovi
- (d) WhatsApp/Viber dugme + linkovi
← custom: forma koja nam šalje mail, Instagram, WA/Viber dugme

## E. Postavljanje i održavanje

**21. Gdje se aplikacija postavlja (hosting)?**
- (a) Vercel (preporuka za Next.js)                 ← izabrano
- (b) Netlify
- (c) Sopstveni VPS server
- (d) Svejedno, ti izaberi

**22. Domen?**
- (a) Već imam domen
- (b) Sada besplatna Vercel adresa, domen kasnije   ← izabrano
- (c) Kupiću, treba mi savjet
- (d) Domen + poddomen po lokalu

**23. Okruženja?**
- (a) Samo uživo (produkcija)
- (b) Produkcija + pregled izmjena (preview)
- (c) Produkcija + test okruženje + preview          ← izabrano
- (d) Svejedno, ti izaberi

**24. Praćenje grešaka?**
- (a) Sentry (besplatni plan)                       ← izabrano
- (b) Samo Vercel logovi
- (c) Bez praćenja
- (d) Sentry kasnije, sada logovi

**25. Automatsko objavljivanje izmjena?**
- (a) Vercel automatski sa GitHub-a                 ← izabrano
- (b) GitHub Actions sa testovima, pa Vercel
- (c) Ručno objavljivanje
- (d) Svejedno, ti izaberi

## F. Kvalitet i ograničenja

**26. Koliko automatskih testova?**
- (a) Skoro sve pokriveno (90%+)                    ← izabrano
- (b) Većina koda (70–90%)
- (c) Samo najvažniji tokovi
- (d) Samo testovi cijelog toka kroz browser

**27. Koliko brzo se meni mora otvoriti na telefonu (4G)?**
- (a) Ispod 1 sekunde
- (b) Ispod 2 sekunde
- (c) Ispod 3 sekunde                               ← izabrano
- (d) Nije prioritet

**28. Jezik panela za vlasnika i osoblje?**
- (a) Samo srpski
- (b) Srpski + engleski
- (c) Sva 4 jezika
- (d) Srpski sada, ostali kasnije
← custom: glavni je srpski, ali dodaj da se može prebaciti na engleski

**29. Zaštita od lažnih porudžbina?**
- (a) Bez zaštite
- (b) Osoblje ručno prihvata svaku porudžbinu
- (c) Ograničen broj porudžbina po stolu u kratkom vremenu
- (d) Ručno prihvatanje + ograničenje
← custom: bez zaštite, jer osoblje prihvata ručno pa zna je li lažno ili ne

**30. Pravni dokumenti?**
- (a) Politika privatnosti + uslovi korišćenja (GDPR stil)
- (b) Samo osnovni uslovi korišćenja
- (c) Ništa za sada                                 ← izabrano
- (d) Kompletna pravna dokumentacija
