# F067: Dnevna statistika koja ostaje zauvijek

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 45 minutes
**Depends on:** F050

## Assertion IDs covered
- AS-142: Statistika ostaje dostupna i nakon brisanja detalja starih porudžbina.
- AS-153: Statistika se može pregledati sedmično i mjesečno, uključujući periode starije od 7 dana.

## Draft scope
- Tabela dnevne statistike po lokalu i proizvodu (broj porudžbina, količine, zbir vremena posluženja)
- Ažuriranje kada porudžbina pređe u Posluženo / Odbijeno
- Sedmični i mjesečni zbirovi iz dnevnih

## Files (approximate)
supabase/migrations/*_stats.sql, src/lib/stats/*

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F067-clarification.md)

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
- Tabele `daily_venue_stats` (venue_id, day, orders_count, served_count, rejected_count, serve_seconds_sum) i `daily_product_stats` (venue_id, day, product_name, quantity).
- Trigger pri prelazu u served/rejected ažurira dnevne redove (dan po Europe/Podgorica).
- Sedmica/mjesec = zbir dnevnih redova.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Integracioni test protiv Supabase (migracija primijenjena, upiti rade) — pokriva:
  - AS-142: Statistika ostaje dostupna i nakon brisanja detalja starih porudžbina.
  - AS-153: Statistika se može pregledati sedmično i mjesečno, uključujući periode starije od 7 dana.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Napomena orkestratora (F100)
`orders.table_id` može biti NULL (sto obrisan); naziv stola je u `orders.table_name`. Prikazi istorije/statistike koriste `table_name` kada je `table_id` NULL.
