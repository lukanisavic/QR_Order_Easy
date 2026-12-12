# F008: Tabele lokala i korisničkih profila

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 30 minutes
**Depends on:** F004

## Assertion IDs covered
- AS-062: Neprijavljen korisnik ne može pročitati podatke o korisnicima i zaposlenima.

## Draft scope
- Tabela lokala: naziv, status (na čekanju/proba/aktivan/isključen/odbijen), proba do, logo, boja
- Tabela profila: uloga (superadmin/vlasnik/zaposleni), korisničko ime (jedinstveno), lokal
- Migracija u supabase/migrations

## Files (approximate)
supabase/migrations/*_venues_profiles.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F008-clarification.md)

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
- `venues`: id, name, status enum (pending, trial, active, disabled, rejected), trial_ends_at, paid_until (nullable), logo_url, brand_color, created_at.
- `profiles`: id = auth.users.id, role enum (superadmin, owner, staff), username citext unique (mala slova, a-z 0-9 . _, 3–30), venue_id (null za superadmin), display_name.
- Jedan vlasnik = jedan lokal (unique owner po venue).
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Integracioni test protiv Supabase (migracija primijenjena, upiti rade) — pokriva:
  - AS-062: Neprijavljen korisnik ne može pročitati podatke o korisnicima i zaposlenima.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
