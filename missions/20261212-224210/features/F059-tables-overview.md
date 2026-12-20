# F059: Pregled stolova i automatsko oslobađanje

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F052, F058

## Assertion IDs covered
- AS-135: Panel osoblja ima pregled svih stolova sa oznakom koji stolovi imaju aktivne porudžbine ili pozive.
- AS-136: Sto se automatski prikazuje kao slobodan kada su sve njegove porudžbine poslužene ili odbijene i nema otvorenih poziva.

## Draft scope
- Mreža stolova: slobodan / aktivna porudžbina / poziv
- Sto je slobodan kada nema neposluženih porudžbina ni otvorenih poziva

## Files (approximate)
src/components/staff/tables-grid.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F059-clarification.md)

- Način: Server komponenta za čitanje + Server Actions za izmjene (zod + provjera uloge), klijentske komponente samo za interakciju
- Oblik podataka: Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal
- Gdje živi stanje: Baza je izvor istine; lokalno stanje forme u react-hook-form; nakon izmjene revalidatePath
- Prikazana stanja: Učitavanje (skeleton), prazno, greška, uspjeh (toast)
- Greške: Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry
- Prazno stanje: Kratka poruka + dugme za prvu akciju
- Provjera unosa: zod šema dijeljena između forme i servera
- Brzina: Akcija < 500 ms (p95), ekran < 2 s
- Pristup: Prema ugovoru: provjera uloge i venue_id na serveru + RLS
- Ekrani (responsive): Mobilni (375 px), tablet i desktop

### Follow-up decisions
- Potvrde brisanja: Dijalog potvrde za svako brisanje
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit testovi komponenti i server akcija + Playwright tok kroz panel — pokriva:
  - AS-135: Panel osoblja ima pregled svih stolova sa oznakom koji stolovi imaju aktivne porudžbine ili pozive.
  - AS-136: Sto se automatski prikazuje kao slobodan kada su sve njegove porudžbine poslužene ili odbijene i nema otvorenih poziva.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (2026-12-20, iz pregleda F058)
- **Prvo ispraviti** (`staff-orders-provider.tsx`, `reload`): porudžbine i zahtjevi se čitaju zajedno (`Promise.all`), pa neuspjeh čitanja zahtjeva zaustavi i osvježavanje porudžbina (i obrnuto). Svaka lista mora da se osvježi nezavisno; neuspjeh bilo koje i dalje se broji za oznaku „Veza prekinuta“. Test za oba smjera.
- Pregled stolova ide na postojeću stranicu /osoblje/stolovi i koristi StaffOrdersProvider iz layout-a (bez druge Realtime pretplate), pa se mijenja uživo i sam oslobađa sto.
- Porudžbine i zahtjevi se vežu za sto preko `table_id`, NE preko naziva (naziv je snimak i sto može biti preimenovan, dva stola mogu imati isti naziv). StaffOrder i StaffRequest sada nemaju `table_id` — dodati ga u upit i tip. Porudžbina čiji je sto obrisan ne smije srušiti prikaz.
- Stolovi se sortiraju po broju. Sto sa porudžbinom i pozivom istovremeno pokazuje oba. Oznaka ne smije biti samo boja (tekst uz boju).
- Spisak stolova dodat/preimenovan/deaktiviran u panelu vlasnika pojavljuje se najkasnije uz rezervno osvježavanje ili ponovno otvaranje stranice. Deaktiviran sto bez aktivnosti se ne prikazuje, sa aktivnošću da.
- Ručno oslobađanje je F060; ovdje ga ne raditi.
- Pokrivenost grana je tik iznad praga (90,49%): nove grane pokriti testovima prije slanja.
