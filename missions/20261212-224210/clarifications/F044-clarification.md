# F044 Razjašnjenje — Korpa: dodaj, količina, ukloni, čuvanje

_Napravljeno: 2026-12-13_  _Mode: accept-defaults (korisnik: „accept svaki dio“; tehnička pitanja = ★; funkcionalna pitanja postavljena posebno — vidi clarifications/FUNKCIONALNE-ODLUKE.md)_

## Runda A — 10 pitanja

**1. Način**
- (a) Server-rendered stranica + male klijentske komponente; podaci gosta samo preko RPC funkcija sa tokenom stola   ★ ← izabrano
- (b) Sve na klijentu
- (c) API rute
- (d) Svejedno

**2. Oblik podataka**
- (a) Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal   ★ ← izabrano
- (b) Ručni tipovi
- (c) any
- (d) Svejedno

**3. Gdje živi stanje**
- (a) Baza je izvor istine; lokalno stanje forme u react-hook-form; nakon izmjene revalidatePath   ★ ← izabrano
- (b) Globalni store
- (c) localStorage
- (d) Svejedno

**4. Prikazana stanja**
- (a) Učitavanje (skeleton), prazno, greška, uspjeh (toast)   ★ ← izabrano
- (b) Samo uspjeh
- (c) Bez učitavanja
- (d) Svejedno

**5. Greške**
- (a) Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry   ★ ← izabrano
- (b) Samo console
- (c) alert()
- (d) Pad

**6. Prazno stanje**
- (a) Kratka poruka + dugme za prvu akciju   ★ ← izabrano
- (b) Prazno
- (c) Skeleton zauvijek
- (d) Svejedno

**7. Provjera unosa**
- (a) zod šema dijeljena između forme i servera   ★ ← izabrano
- (b) Samo na klijentu
- (c) Samo na serveru
- (d) Bez

**8. Brzina**
- (a) Meni < 3 s na 4G (AS-119); akcije gosta < 1 s   ★ ← izabrano
- (b) Nije bitno
- (c) < 1 s sve
- (d) < 5 s

**9. Pristup**
- (a) Gost bez naloga; samo podaci tog stola/uređaja preko security definer RPC   ★ ← izabrano
- (b) Javno sve
- (c) Prijava gosta
- (d) Svejedno

**10. Ekrani**
- (a) Prvo mobilni (375 px), radi i na tabletu/desktopu   ★ ← izabrano
- (b) Samo desktop
- (c) Samo mobilni
- (d) Svejedno

## Runda B — 5 dodatnih

**11. Jezik**
- (a) Sav tekst gosta na srpskom (AS-116/117)   ★ ← izabrano
- (b) sr+en
- (c) Svejedno
- (d) —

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
- (a) Unit testovi komponenti + Playwright tok na mobilnom profilu   ★ ← izabrano
- (b) Samo unit
- (c) Samo Playwright
- (d) Ručno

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
