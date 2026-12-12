# F068 Razjašnjenje — Automatsko brisanje porudžbina starijih od 7 dana

_Napravljeno: 2026-12-13_  _Mode: accept-defaults (korisnik: „accept svaki dio“; tehnička pitanja = ★; funkcionalna pitanja postavljena posebno — vidi clarifications/FUNKCIONALNE-ODLUKE.md)_

## Runda A — 10 pitanja

**1. Način**
- (a) Supabase Cron (pg_cron) u SQL migraciji   ★ ← izabrano
- (b) Vercel Cron
- (c) Ručno
- (d) Edge function

**2. Raspored**
- (a) Jednom dnevno u 02:00 UTC   ★ ← izabrano
- (b) Svaki sat
- (c) Sedmično
- (d) Na zahtjev

**3. Maks. trajanje**
- (a) < 1 min (batch brisanje)   ★ ← izabrano
- (b) Neograničeno
- (c) < 10 s
- (d) Svejedno

**4. Greške**
- (a) Posao se ponavlja sutradan; greška vidljiva u cron.job_run_details   ★ ← izabrano
- (b) Alarm
- (c) Ignorisati
- (d) Pad

**5. Istorija posla**
- (a) cron.job_run_details se čisti (starije od 7 dana)   ★ ← izabrano
- (b) Ne čisti se
- (c) Svejedno
- (d) N/A

**6. Prazno stanje**
- (a) Ništa za brisanje → posao završi bez greške   ★ ← izabrano
- (b) Greška
- (c) Svejedno
- (d) N/A

**7. Šta se briše**
- (a) Samo porudžbine/pozivi stariji od 7 dana; statistika ostaje   ★ ← izabrano
- (b) Sve starije od 7 dana
- (c) Samo poslužene
- (d) Svejedno

**8. Brzina**
- (a) Ne blokira rad lokala (02:00 UTC)   ★ ← izabrano
- (b) Nije bitno
- (c) Mjeriti
- (d) N/A

**9. Pristup**
- (a) Izvršava baza (postgres uloga); niko iz aplikacije   ★ ← izabrano
- (b) Superadmin dugme
- (c) Javno
- (d) Svejedno

**10. Šta se dira**
- (a) Nova migracija sa cron.schedule   ★ ← izabrano
- (b) Postojeće migracije
- (c) Kod aplikacije
- (d) Svejedno

## Runda B — 5 dodatnih

**11. Vremenska zona**
- (a) Raspored u UTC, statistika po Europe/Podgorica   ★ ← izabrano
- (b) Sve lokalno
- (c) Svejedno
- (d) N/A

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
- (a) Integracioni test: stari redovi obrisani, novi i statistika ostaju   ★ ← izabrano
- (b) Unit test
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
