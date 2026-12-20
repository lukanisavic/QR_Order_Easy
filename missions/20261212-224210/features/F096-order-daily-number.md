# F096: Dnevni broj porudžbine „#12“

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F046, F052, F048

## Assertion IDs covered
- AS-177: Svaka porudžbina dobija redni broj koji svaki dan kreće od 1, posebno za svaki lokal.
- AS-178: Gost i osoblje vide redni broj porudžbine u obliku „#12“.

## Draft scope
- daily_number se dodjeljuje u submit_order: max(broj) za lokal i današnji dan (Europe/Podgorica) + 1, bez sudara (zaključavanje)
- Prikaz „#12“ kod gosta i u panelu osoblja/vlasnika
- Ako je dio ovoga već urađen u roditeljskom dijelu, dopuniti samo ono što nedostaje i dodati testove.

## Notes for clarification
- Dodato nakon odobrenja iz funkcionalnih odluka korisnika (clarifications/FUNKCIONALNE-ODLUKE.md).
- MCP at run: Supabase MCP ako dio mijenja šemu ili RPC funkcije

---

## Clarified implementation (naslijeđeno od F046)
- Način: Server Action ili Postgres RPC sa zod provjerom; logika u src/lib (testabilna)
- Oblik podataka: Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal
- Gdje živi stanje: Baza je izvor istine; lokalno stanje forme u react-hook-form; nakon izmjene revalidatePath
- Ugovor (rezultat): { ok: true, data } | { ok: false, error: ključ prevoda }
- Greške: Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry
- Prazno stanje: Kratka poruka + dugme za prvu akciju
- Provjera unosa: zod šema dijeljena između forme i servera
- Brzina: Akcija < 500 ms (p95), ekran < 2 s
- Pristup: Prema ugovoru: provjera uloge i venue_id na serveru + RLS
- Ekrani (responsive): Mobilni (375 px), tablet i desktop

### Follow-up decisions
- Logovanje: Bez ličnih podataka u logovima; greške u Sentry
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Postgres RPC `submit_order(table_token, device_token, items jsonb)` security definer: provjerava aktivan sto, lokal (trial/active), dostupnost i vidljivost proizvoda, kopira naziv i cijenu, vraća id i dnevni broj porudžbine.
- Ograničenja: 1–50 stavki, količina 1–20, napomena ≤200 znakova.
- Greška za nedostupan proizvod vraća njegov naziv.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** unit + integracioni test (i Playwright za ekrane) — pokriva:
  - AS-177: Svaka porudžbina dobija redni broj koji svaki dan kreće od 1, posebno za svaki lokal.
  - AS-178: Gost i osoblje vide redni broj porudžbine u obliku „#12“.
- **Failure test:** test za odbijanje neispravnog unosa / zabranjenog stanja
- **Manual verification:** kratak scenario od 3 koraka u handoff-u
- **Side-effect verification:** postojeći testovi roditeljskog dijela i dalje prolaze
- **Evidence artifact:** izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (2026-12-21)
- Već postoji, NE praviti ponovo: kolone `order_day` / `daily_number`, okidač sa `pg_advisory_xact_lock` koji dodjeljuje max+1 po lokalu i danu (Europe/Podgorica, po `created_at`), jedinstveni indeks (venue_id, order_day, daily_number), zaštita od izmjene broja, `submit_order` vraća `daily_number` (i pri ponovljenom slanju istim ključem isti broj), prikaz „#N“ na kartici osoblja i u istoriji. Provjeriti live kroz MCP i dopuniti samo što nedostaje.
- Provjeriti prikaz kod GOSTA (potvrda poslije slanja i „Moje porudžbine“): ako „#N“ ne piše tamo, dodati.
- Testovi sa oznakama AS-177 / AS-178 (sada ih nema): živi test da dva lokala istog dana imaju svoje brojeve od 1; da istovremena slanja (npr. 10 paralelnih) dobiju 1..10 bez duplikata i rupa; da ponovljeno slanje istim ključem ne troši novi broj; da broj kreće od 1 poslije ponoći po Europe/Podgorica (porudžbina u 23:59 i 00:01 lokalnog vremena, uključujući dan promjene ljetnog/zimskog vremena) — vrijeme postaviti kroz admin klijent ili čistu funkciju, ne čekati sat; da zaposleni i vlasnik ne mogu promijeniti broj. E2E: gost i osoblje vide isti „#N“.
