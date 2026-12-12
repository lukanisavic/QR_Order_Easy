# F057 Razjašnjenje — Pomjeranje statusa i usklađivanje panela

_Napravljeno: 2026-12-13_  _Mode: accept-defaults (korisnik: „accept svaki dio“; tehnička pitanja = ★; funkcionalna pitanja postavljena posebno — vidi clarifications/FUNKCIONALNE-ODLUKE.md)_

## Runda A — 10 pitanja

**1. Način**
- (a) Server komponenta za čitanje + Server Actions za izmjene (zod + provjera uloge), klijentske komponente samo za interakciju   ★ ← izabrano
- (b) Sve na klijentu sa direktnim Supabase pozivima
- (c) API rute
- (d) Svejedno

**2. Oblik podataka**
- (a) Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal   ★ ← izabrano
- (b) Ručni tipovi
- (c) any
- (d) Svejedno

**3. Gdje živi stanje**
- (a) Lista u klijentskom stanju, inicijalno sa servera, ažurira se iz Realtime događaja; pri ponovnom spajanju ponovo učitava   ★ ← izabrano
- (b) Polling svakih 10 s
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
- (a) Događaj vidljiv < 2 s (AS-122/132)   ★ ← izabrano
- (b) < 10 s
- (c) Nije bitno
- (d) < 500 ms

**9. Pristup**
- (a) Prema ugovoru: provjera uloge i venue_id na serveru + RLS   ★ ← izabrano
- (b) Samo na klijentu
- (c) Samo RLS
- (d) Svejedno

**10. Ekrani (responsive)**
- (a) Mobilni (375 px), tablet i desktop   ★ ← izabrano
- (b) Samo desktop
- (c) Samo mobilni
- (d) Svejedno

## Runda B — 5 dodatnih

**11. Prekid veze**
- (a) Oznaka „Veza prekinuta“ + automatsko ponovno spajanje i učitavanje   ★ ← izabrano
- (b) Ništa
- (c) Reload stranice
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
- (a) Integracioni/Playwright test sa dva konteksta (promjena stiže < 2 s)   ★ ← izabrano
- (b) Unit sa lažnim kanalom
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
