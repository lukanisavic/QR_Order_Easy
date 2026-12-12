# F005 Razjašnjenje — Višejezičnost (next-intl) — srpski podrazumijevano

_Napravljeno: 2026-12-13_  _Mode: accept-defaults (korisnik: „accept svaki dio“; tehnička pitanja = ★; funkcionalna pitanja postavljena posebno — vidi clarifications/FUNKCIONALNE-ODLUKE.md)_

## Runda A — 10 pitanja

**1. Način podešavanja**
- (a) Zvanična komanda/paket prema tech-decisions, minimalna konfiguracija   ★ ← izabrano
- (b) Ručna konfiguracija od nule
- (c) Gotov šablon
- (d) Odložiti

**2. Gdje stoji konfiguracija**
- (a) U korijenu projekta / src/lib prema File layout iz tech-decisions   ★ ← izabrano
- (b) Sve u jednom fajlu
- (c) U package.json
- (d) Svejedno

**3. Tajni podaci**
- (a) Samo iz .env; ništa tajno u kodu ni u gitu   ★ ← izabrano
- (b) Konstanta u kodu
- (c) Oba
- (d) Svejedno

**4. Šta kada nedostaje env varijabla**
- (a) Jasna greška pri pokretanju sa imenom varijable (bez vrijednosti)   ★ ← izabrano
- (b) Tiho ignorisati
- (c) Podrazumijevana vrijednost
- (d) Pad bez poruke

**5. Greške**
- (a) Neočekivane greške u Sentry, korisniku razumljiva poruka   ★ ← izabrano
- (b) Samo console
- (c) Ignorisati
- (d) Pad

**6. Prazno stanje**
- (a) N/A za podešavanje   ★ ← izabrano
- (b) Poruka
- (c) Skeleton
- (d) Svejedno

**7. Provjera unosa**
- (a) zod gdje postoji unos; tipovi strogo   ★ ← izabrano
- (b) Bez provjere
- (c) Samo TypeScript
- (d) Svejedno

**8. Brzina**
- (a) Bez uticaja na brzinu stranica   ★ ← izabrano
- (b) Mjeriti
- (c) Nije bitno
- (d) Lighthouse

**9. Pristup**
- (a) Prema ulozi iz ugovora; ovaj dio ne otvara nove javne podatke   ★ ← izabrano
- (b) Javno
- (c) Samo admin
- (d) Svejedno

**10. Šta se dira**
- (a) Novi fajlovi ovog dijela (src/i18n/*) + package.json/.env.example po potrebi   ★ ← izabrano
- (b) I postojeći kod drugih dijelova
- (c) Samo package.json
- (d) Svejedno

## Runda B — 5 dodatnih

**11. Verzije**
- (a) Prema tech-decisions (provjereno 2026-12-12)   ★ ← izabrano
- (b) Najnovije u trenutku rada ako se razlikuju — uz zapis u handoff
- (c) Starije stabilne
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
- (a) Komanda/test koji dokazuje da podešavanje radi (build + probni test)   ★ ← izabrano
- (b) Unit test
- (c) Playwright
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
