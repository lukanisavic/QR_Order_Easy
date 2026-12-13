# F036: Preuzimanje QR koda kao PNG

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 15 minutes
**Depends on:** F035

## Assertion IDs covered
- AS-088: Vlasnik može preuzeti QR kod jednog stola kao PNG sliku.
- AS-089: Preuzeti PNG sadrži QR kod koji se dekodira u ispravnu adresu tog stola.

## Draft scope
- Dugme „Preuzmi PNG“ po stolu
- Test: dekodiran PNG daje ispravnu adresu

## Files (approximate)
src/components/panel/table-qr.tsx, tests/unit/qr.test.ts

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F036-clarification.md)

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
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit testovi logike + integracioni test protiv Supabase — pokriva:
  - AS-088: Vlasnik može preuzeti QR kod jednog stola kao PNG sliku.
  - AS-089: Preuzeti PNG sadrži QR kod koji se dekodira u ispravnu adresu tog stola.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dodatno (orkestrator, nakon F035)
Lokalni `npm test` (protiv žive baze) pada u AS-067 i AS-072 testovima, dok u CI-ju (lokalni stek) prolaze. Prije svega ostalog istražiti uzrok (npr. zaostali podaci na živoj bazi, redosljed, vrijeme) i popraviti tako da pun `npm test` prolazi i lokalno. Zapisati uzrok u handoff.
