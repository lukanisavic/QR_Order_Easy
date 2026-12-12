# F050: Pravila promjene statusa na serveru

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F010

## Assertion IDs covered
- AS-131: Status porudžbine se može pomjeriti samo na sljedeći korak redom Primljeno → U pripremi → Spremno → Posluženo, ne unazad.
- AS-061: Gost ne može direktno promijeniti status porudžbine.
- AS-130: Zaposleni može odbiti porudžbinu samo uz unesen razlog.

## Draft scope
- Dozvoljeni prelazi: Na čekanju → Primljeno/Odbijeno; Primljeno → U pripremi → Spremno → Posluženo
- Odbijanje traži razlog
- Bilježenje vremena svakog statusa i korisnika
- Samo osoblje/vlasnik tog lokala

## Files (approximate)
src/lib/orders/status.ts, supabase/migrations/*_order_status.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F050-clarification.md)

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
- Jedna SQL funkcija `set_order_status(order_id, new_status, reason)` sa dozvoljenim prelazima: pending→accepted|rejected; accepted→preparing; preparing→ready; ready→served.
- Bilježi vrijeme statusa i auth.uid() (accepted_by, served_by). Odbijanje traži razlog.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Integracioni test protiv Supabase (migracija primijenjena, upiti rade) — pokriva:
  - AS-131: Status porudžbine se može pomjeriti samo na sljedeći korak redom Primljeno → U pripremi → Spremno → Posluženo, ne unazad.
  - AS-061: Gost ne može direktno promijeniti status porudžbine.
  - AS-130: Zaposleni može odbiti porudžbinu samo uz unesen razlog.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
