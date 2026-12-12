# F067 Razjašnjenje — Dnevna statistika koja ostaje zauvijek

_Napravljeno: 2026-12-13_  _Mode: accept-defaults (korisnik: „accept svaki dio“; tehnička pitanja = ★; funkcionalna pitanja postavljena posebno — vidi clarifications/FUNKCIONALNE-ODLUKE.md)_

## Runda A — 10 pitanja

**1. Način**
- (a) SQL migracija u supabase/migrations primijenjena preko Supabase MCP apply_migration   ★ ← izabrano
- (b) Ručno u dashboard-u
- (c) ORM (Prisma/Drizzle)
- (d) Svejedno

**2. Oblik podataka**
- (a) Normalizovane tabele sa venue_id, enum tipovi za statuse, timestamptz   ★ ← izabrano
- (b) JSONB polja
- (c) Jedna velika tabela
- (d) Svejedno

**3. Gdje živi stanje**
- (a) U Postgres-u; izvedene vrijednosti računa baza (trigger/funkcija)   ★ ← izabrano
- (b) U aplikaciji
- (c) U kešu
- (d) Svejedno

**4. Vraćanje unazad (rollback)**
- (a) Nova migracija koja poništava; postojeće se ne mijenjaju   ★ ← izabrano
- (b) Brisanje migracije
- (c) Ručno
- (d) Bez plana

**5. Tolerancija gubitka podataka**
- (a) Nula — migracije ne brišu postojeće podatke   ★ ← izabrano
- (b) Prihvatljivo u razvoju
- (c) Svejedno
- (d) N/A

**6. Prazno stanje**
- (a) Tabele prazne; aplikacija radi bez redova   ★ ← izabrano
- (b) Početni podaci
- (c) Svejedno
- (d) N/A

**7. Ograničenja**
- (a) CHECK/NOT NULL/UNIQUE u bazi uz zod u aplikaciji   ★ ← izabrano
- (b) Samo u aplikaciji
- (c) Samo u bazi
- (d) Bez

**8. Brzina**
- (a) Indeksi na venue_id i stranim ključevima; upiti panela < 200 ms   ★ ← izabrano
- (b) Bez indeksa
- (c) Nije bitno
- (d) < 50 ms

**9. Pristup**
- (a) RLS uključen na svakoj novoj tabeli od prve migracije   ★ ← izabrano
- (b) RLS kasnije
- (c) Bez RLS
- (d) Svejedno

**10. Šta se dira**
- (a) Samo nova migracija + regenerisani database.types.ts   ★ ← izabrano
- (b) I postojeće migracije
- (c) I kod aplikacije
- (d) Svejedno

## Runda B — 5 dodatnih

**11. Tipovi**
- (a) Nakon migracije regenerisati database.types.ts   ★ ← izabrano
- (b) Ručno
- (c) Bez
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
- (a) Integracioni test protiv Supabase (migracija primijenjena, upiti rade)   ★ ← izabrano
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
