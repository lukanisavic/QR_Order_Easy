# F082 Razjašnjenje — Slanje kontakt poruke na email (Resend)

_Napravljeno: 2026-12-13_  _Mode: accept-defaults (korisnik: „accept svaki dio“; tehnička pitanja = ★; funkcionalna pitanja postavljena posebno — vidi clarifications/FUNKCIONALNE-ODLUKE.md)_

## Runda A — 10 pitanja

**1. Način**
- (a) Server Action ili Postgres RPC sa zod provjerom; logika u src/lib (testabilna)   ★ ← izabrano
- (b) Logika u komponenti
- (c) API ruta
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

**4. Ugovor (rezultat)**
- (a) { ok: true, data } | { ok: false, error: ključ prevoda }   ★ ← izabrano
- (b) Baca izuzetak
- (c) Vraća null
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
- (a) Akcija < 500 ms (p95), ekran < 2 s   ★ ← izabrano
- (b) < 100 ms
- (c) Nije bitno
- (d) < 5 s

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

**11. Logovanje**
- (a) Bez ličnih podataka u logovima; greške u Sentry   ★ ← izabrano
- (b) Sve u log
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
- (a) Unit testovi logike + integracioni test protiv Supabase   ★ ← izabrano
- (b) Samo unit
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
