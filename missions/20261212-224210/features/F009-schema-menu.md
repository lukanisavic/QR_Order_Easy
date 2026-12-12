# F009: Tabele kategorija i proizvoda

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 30 minutes
**Depends on:** F008

## Assertion IDs covered
- AS-058: Vlasnik lokala A ne može izmijeniti ni obrisati proizvode ili kategorije lokala B, ni direktnim pozivom baze.

## Draft scope
- Kategorije: naziv, redosljed, slika
- Proizvodi: naziv, opis, cijena (numeric 10,2), sakriven, nema trenutno
- Indeksi po lokalu

## Files (approximate)
supabase/migrations/*_menu.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F009-clarification.md)

- Način: SQL migracija u supabase/migrations primijenjena preko Supabase MCP apply_migration
- Oblik podataka: Normalizovane tabele sa venue_id, enum tipovi za statuse, timestamptz
- Gdje živi stanje: U Postgres-u; izvedene vrijednosti računa baza (trigger/funkcija)
- Vraćanje unazad (rollback): Nova migracija koja poništava; postojeće se ne mijenjaju
- Tolerancija gubitka podataka: Nula — migracije ne brišu postojeće podatke
- Prazno stanje: Tabele prazne; aplikacija radi bez redova
- Ograničenja: CHECK/NOT NULL/UNIQUE u bazi uz zod u aplikaciji
- Brzina: Indeksi na venue_id i stranim ključevima; upiti panela < 200 ms
- Pristup: RLS uključen na svakoj novoj tabeli od prve migracije
- Šta se dira: Samo nova migracija + regenerisani database.types.ts

### Follow-up decisions
- Tipovi: Nakon migracije regenerisati database.types.ts
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- `categories`: id, venue_id, name, position int, image_url, created_at.
- `products`: id, venue_id, category_id (on delete cascade), name, description, price numeric(10,2) check > 0, is_hidden bool, is_unavailable bool, position.
- Indeksi: (venue_id), (category_id, position).
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Integracioni test protiv Supabase (migracija primijenjena, upiti rade) — pokriva:
  - AS-058: Vlasnik lokala A ne može izmijeniti ni obrisati proizvode ili kategorije lokala B, ni direktnim pozivom baze.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
