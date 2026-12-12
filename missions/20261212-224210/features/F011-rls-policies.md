# F011: RLS pravila za sve tabele

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 45 minutes
**Depends on:** F010

## Assertion IDs covered
- AS-057: Vlasnik lokala A ne može pročitati porudžbine lokala B, ni direktnim pozivom baze.
- AS-058: Vlasnik lokala A ne može izmijeniti ni obrisati proizvode ili kategorije lokala B, ni direktnim pozivom baze.
- AS-059: Zaposleni lokala A ne vidi porudžbine ni stolove lokala B.
- AS-062: Neprijavljen korisnik ne može pročitati podatke o korisnicima i zaposlenima.
- AS-081: Zaposleni ne može promijeniti cijenu, naziv ni kategoriju proizvoda, niti obrisati proizvod, ni direktnim pozivom baze.

## Draft scope
- Svaki lokal čita i mijenja samo svoje redove
- Zaposleni smije mijenjati samo polje „nema trenutno“ na proizvodu
- Gost (anonimno) čita samo javni meni aktivnih lokala; upis porudžbina ide preko serverske funkcije
- Superadmin vidi sve

## Files (approximate)
supabase/migrations/*_rls.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F011-clarification.md)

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
- Pomoćne SQL funkcije (security definer, stable): current_role(), current_venue_id(), is_superadmin().
- Vlasnik: sve nad redovima svog venue_id. Zaposleni: čitanje svog lokala; update samo orders.status/service_requests.resolved_* (preko RPC) i products.is_unavailable (kolonska prava ili RPC).
- anon: nema direktnog pristupa tabelama; meni i porudžbine gosta idu preko security definer RPC funkcija koje primaju token stola.
- Realtime publikacija: orders, service_requests, products.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Integracioni test protiv Supabase (migracija primijenjena, upiti rade) — pokriva:
  - AS-057: Vlasnik lokala A ne može pročitati porudžbine lokala B, ni direktnim pozivom baze.
  - AS-058: Vlasnik lokala A ne može izmijeniti ni obrisati proizvode ili kategorije lokala B, ni direktnim pozivom baze.
  - AS-059: Zaposleni lokala A ne vidi porudžbine ni stolove lokala B.
  - AS-062: Neprijavljen korisnik ne može pročitati podatke o korisnicima i zaposlenima.
  - AS-081: Zaposleni ne može promijeniti cijenu, naziv ni kategoriju proizvoda, niti obrisati proizvod, ni direktnim pozivom baze.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
