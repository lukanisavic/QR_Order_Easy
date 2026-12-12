# F031 Razjašnjenje — Ugrađena galerija slika kategorija

_Napravljeno: 2026-12-13_  _Mode: accept-defaults (korisnik: „accept svaki dio“; tehnička pitanja = ★; funkcionalna pitanja postavljena posebno — vidi clarifications/FUNKCIONALNE-ODLUKE.md)_

## Runda A — 10 pitanja

**1. Način**
- (a) TypeScript skripta u scripts/ (tsx) ili statični fajlovi prema nacrtu   ★ ← izabrano
- (b) SQL seed
- (c) Ručno
- (d) Svejedno

**2. Ponovljivost**
- (a) Idempotentno: ponovno pokretanje ne pravi duplikate   ★ ← izabrano
- (b) Jednokratno
- (c) Svejedno
- (d) N/A

**3. Tajni podaci**
- (a) Iz .env, nikad u kodu   ★ ← izabrano
- (b) U kodu
- (c) Svejedno
- (d) N/A

**4. Greške**
- (a) Jasna poruka i izlaz sa kodom 1, bez djelimičnih podataka   ★ ← izabrano
- (b) Nastaviti
- (c) Ignorisati
- (d) Svejedno

**5. Izvor sadržaja**
- (a) Prema nacrtu i funkcionalnim odlukama   ★ ← izabrano
- (b) Nasumično
- (c) Korisnik šalje
- (d) Svejedno

**6. Prazno stanje**
- (a) N/A   ★ ← izabrano
- (b) Poruka
- (c) Svejedno
- (d) —

**7. Provjera**
- (a) zod/tipovi nad ulaznim podacima   ★ ← izabrano
- (b) Bez
- (c) Svejedno
- (d) N/A

**8. Brzina**
- (a) Nije bitna   ★ ← izabrano
- (b) Mjeriti
- (c) —
- (d) —

**9. Pristup**
- (a) Pokreće orkestrator/radnik; koristi admin klijent   ★ ← izabrano
- (b) Javno
- (c) Svejedno
- (d) N/A

**10. Šta se dira**
- (a) scripts/ ili public/ prema nacrtu   ★ ← izabrano
- (b) Kod aplikacije
- (c) Svejedno
- (d) N/A

## Runda B — 5 dodatnih

**11. Ispis**
- (a) Ispisuje sažetak bez tajnih vrijednosti   ★ ← izabrano
- (b) Ispisuje sve
- (c) Ništa
- (d) Svejedno

**12. Imenovanje**
- (a) Kod engleski, rute/tekstovi srpski (Conventions)   ★ ← izabrano
- (b) Sve srpski
- (c) Sve engleski
- (d) Svejedno

**13. Testabilnost**
- (a) Logika izdvojena u src/lib čiste funkcije   ★ ← izabrano
- (b) Logika u komponentama
- (c) Svejedno
- (d) N/A

**14. Pristupačnost**
- (a) Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)   ★ ← izabrano
- (b) Puni WCAG AA
- (c) Ništa
- (d) Svejedno

**15. Commit**
- (a) Jedan commit `F<NNN>: <naslov>` na kraju   ★ ← izabrano
- (b) Više manjih commit-ova
- (c) Bez commit-a
- (d) Svejedno

## Runda B — 5 „kad je gotovo“

**16. Glavni test (uspjeh)**
- (a) Skripta se izvrši i rezultat je vidljiv u bazi/aplikaciji   ★ ← izabrano
- (b) Unit
- (c) Ručno
- (d) Sve troje

**17. Test greške**
- (a) Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)   ★ ← izabrano
- (b) Jedan opšti test greške
- (c) Nema
- (d) Ručno

**18. Ručna provjera**
- (a) Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru   ★ ← izabrano
- (b) Demo korisniku
- (c) Pregled logova
- (d) Ništa

**19. Šta ne smije da se desi**
- (a) Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena   ★ ← izabrano
- (b) Snapshot
- (c) Samo ručno
- (d) N/A

**20. Dokaz**
- (a) Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u   ★ ← izabrano
- (b) Samo screenshot
- (c) Samo logovi
- (d) Ništa
