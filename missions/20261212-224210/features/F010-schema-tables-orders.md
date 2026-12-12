# F010: Tabele stolova, porudžbina i poziva

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F009

## Assertion IDs covered
- AS-057: Vlasnik lokala A ne može pročitati porudžbine lokala B, ni direktnim pozivom baze.
- AS-059: Zaposleni lokala A ne vidi porudžbine ni stolove lokala B.

## Draft scope
- Stolovi: naziv, broj, token (jedinstven, stabilan), aktivan
- Porudžbine: sto, token uređaja gosta, status, razlog odbijanja, ko je prihvatio/poslužio, vremena po statusu
- Stavke porudžbine sa kopijom naziva i cijene u trenutku slanja
- Zahtjevi gosta: poziv konobara / plaćanje kartica / keš, riješen

## Files (approximate)
supabase/migrations/*_tables_orders.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F010-clarification.md)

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
- `tables`: id, venue_id, name, number, token text unique (nasumičan, 22+ znaka), is_active, created_at.
- `orders`: id, venue_id, table_id, device_token, status enum (pending, accepted, preparing, ready, served, rejected), reject_reason, accepted_by, served_by, created_at, accepted_at, preparing_at, ready_at, served_at, rejected_at, daily_number.
- `order_items`: order_id, product_id (nullable, on delete set null), name_snapshot, price_snapshot, quantity 1–20, note ≤200.
- `service_requests`: id, venue_id, table_id, device_token, kind enum (waiter, pay_card, pay_cash), resolved_at, resolved_by, created_at.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Integracioni test protiv Supabase (migracija primijenjena, upiti rade) — pokriva:
  - AS-057: Vlasnik lokala A ne može pročitati porudžbine lokala B, ni direktnim pozivom baze.
  - AS-059: Zaposleni lokala A ne vidi porudžbine ni stolove lokala B.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
