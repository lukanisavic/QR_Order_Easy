# Otkrivanje — runda 2

_Zabilježeno: 2026-12-12T22:00:00Z_

**1. Podsjetnik da proba ističe — kako i kada?**
- (a) Obavještenje u panelu vlasnika 7 dana ranije
- (b) Mail + obavještenje u panelu, 7 i 1 dan ranije
- (c) Samo mail, 3 dana ranije
- (d) Samo tebi (superadminu), pa ti kontaktiraš lokal
← custom: obavještenje u panelu 7 dana ranije, ali i ja kontaktiram lokal, tako da stigne i meni

**2. Šta se desi poslije isteka probe ako lokal ne plati?**
- (a) Ništa automatski — ti ručno isključuješ
- (b) Automatski se gasi poručivanje, meni ostaje vidljiv
- (c) Automatski se blokira cijeli lokal
- (d) 3 dana tolerancije, pa automatska blokada
← custom: ja ručno isključujem, a podaci ostaju sačuvani, ali on ne može da koristi dok ne aktivira opet

**3. Resend traži sopstveni domen, a domen kupuješ kasnije. Šta do tada?**
- (a) Supabase ugrađeni mail dok ne kupiš domen, pa Resend
- (b) Kupujem domen odmah, Resend od početka
- (c) Resend testna adresa (šalje samo meni), pa domen
- (d) Svejedno, ti izaberi najbolje
← custom: ajmo bez potvrde emaila ipak

**4. Ko prevodi meni na en/ru/de?**
- (a) Claude (Anthropic)
- (b) OpenAI (GPT)
- (c) DeepL
- (d) Svejedno, najjeftinije i dovoljno dobro
← custom: neka trenutno bude samo na srpskom

**5. Kada se pravi automatski prevod?**
- (a) Automatski pri svakom snimanju proizvoda/kategorije
- (b) Vlasnik klikne dugme „Prevedi meni“
- (c) Automatski + vlasnik može ponovo pokrenuti
- (d) Samo ti (superadmin) pokrećeš prevod
← custom: ajde da ne prevodimo još meni jer treba da se plaća, pa ćemo onda to kasnije, neka bude na srpskom

**6. Test okruženje traži drugu Supabase bazu.**
- (a) Dva besplatna Supabase projekta: produkcija + test
- (b) Jedna baza, test radi lokalno na računaru
- (c) Plaćeni Supabase plan sa granama
- (d) Svejedno, ti izaberi
← custom: možemo li jedan projekt napraviti, sa svim tabelama i da se poveže, pa napravi ti jedan demo restoran da se isproba

**7. Korisničko ime zaposlenog — mora li biti jedinstveno?**
- (a) Jedinstveno u cijeloj platformi                ← izabrano
- (b) Jedinstveno samo u lokalu + šifra lokala pri prijavi
- (c) Sistem dodaje oznaku lokala (npr. marko@kafic1)
- (d) Svejedno, ti izaberi

**8. Vidi li gost status svoje porudžbine?**
- (a) Da, uživo: Primljeno → U pripremi → Spremno → Posluženo   ← izabrano
- (b) Samo „Porudžbina poslata“
- (c) Samo kada osoblje prihvati
- (d) Da, i vidi sve porudžbine svog stola

**9. Može li osoblje odbiti porudžbinu?**
- (a) Da, uz razlog koji gost vidi                  ← izabrano
- (b) Da, bez razloga
- (c) Da, i odbijene se broje u statistici
- (d) Ne, samo se ignoriše

**10. Kada se „zatvara“ sto?**
- (a) Osoblje klikne „Zatvori sto“ kad se plati
- (b) Automatski kada su sve porudžbine poslužene   ← izabrano
- (c) Automatski poslije X sati bez aktivnosti
- (d) Ne zatvara se — porudžbine samo idu u istoriju

**11. Odakle slike kategorija?**
- (a) Vlasnik / ti postavljate sopstvene slike
- (b) Ugrađena galerija gotovih slika + sopstvene
- (c) Ugrađene ilustracije/ikone
- (d) Galerija + sopstvene, obavezno za svaku
← custom: nađi na internetu trenutno, ali vlasnik ili mi postavljamo neke da ima opcija

**12. Kako ti (superadmin) praviš početni meni za lokal?**
- (a) Ulazim u panel lokala „kao vlasnik“
- (b) Imam svoj ekran za uređivanje menija svakog lokala   ← izabrano
- (c) Uvoz iz Excel/CSV fajla
- (d) Ulaz kao vlasnik + Excel/CSV uvoz

**13. Cijena pretplate na landing stranici?**
- (a) Jedan plan, fiksna cijena                     ← izabrano
- (b) Više planova
- (c) „Kontaktirajte nas za cijenu“
- (d) Cijenu mijenjam iz superadmin panela

**14. Lottie animacije na landingu?**
- (a) Besplatne sa LottieFiles, prilagođene u narandžasto
- (b) Pravimo sopstvene animacije u kodu             ← izabrano
- (c) Kombinacija
- (d) Svejedno, ti izaberi

**15. Panel osoblja na uređaju?**
- (a) Obična web stranica                            ← izabrano
- (b) Instalacija na telefon/tablet kao aplikacija
- (c) Instalacija + ekran ostaje upaljen
- (d) Instalacija + ekran upaljen + notifikacije kad je zatvoren

---

## Napomene za planiranje (odgovori iz runde 2 imaju prednost)

Ovdje su samo pobrojana mjesta na kojima runda 2 mijenja rundu 1 ili opis. Odgovori nisu mijenjani.

- R2-3 („bez potvrde emaila“) se sudara sa opisom („lokal mora da potvrdi email“) i sa R1-16 (Resend).
- R2-4 i R2-5 („meni samo na srpskom“) se sudaraju sa R1-17 (AI prevod) i sa opisom (gost bira en/ru/de). Otvoreno je da li se bar interfejs gosta prevodi na en/ru/de.
- R2-6 („jedan Supabase projekat + demo restoran“) se sudara sa R1-23 (produkcija + test + preview).
- R2-14: animacije na landingu su sopstvene, u kodu, a opis pominje „lottie animacija“.
