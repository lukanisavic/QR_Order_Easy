# F060: Istorija posluženih porudžbina

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 15 minutes
**Depends on:** F057

## Assertion IDs covered
- AS-137: Zaposleni vidi listu posluženih porudžbina iz posljednjih 7 dana.

## Draft scope
- Lista posluženih iz posljednjih 7 dana, najnovije prvo

## Files (approximate)
src/app/osoblje/istorija/page.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F060-clarification.md)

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
  - AS-137: Zaposleni vidi listu posluženih porudžbina iz posljednjih 7 dana.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Napomena orkestratora (F100)
`orders.table_id` može biti NULL (sto obrisan); naziv stola je u `orders.table_name`. Prikazi istorije/statistike koriste `table_name` kada je `table_id` NULL.

## Dopuna orkestratora (2026-12-20, iz pregleda F059)
- **Prvo ispraviti** (`src/components/staff/tables-grid.tsx`): kad spisak stolova nije učitan (`initialTables` null), dugme „Pokušaj ponovo“ zove samo `reload(false)` (porudžbine), pa se stolovi ne učitaju do rezervnog osvježavanja. Dugme mora odmah ponovo učitati i spisak stolova. Test: prvo učitavanje neuspješno → klik → stolovi se vide bez čekanja 30 s; i ponovni neuspjeh ostavlja poruku.

## Dopuna orkestratora — istorija
- 7 dana se računa po `served_at` (klizno od sada), najnovije posluženo prvo. Odbijene i aktivne se ne prikazuju. RLS već dijeli lokale; ipak filtrirati i po venue_id.
- Prikaz: broj porudžbine u danu, sto (`table_name`), vrijeme posluženja (datum + sat, vremenska zona lokala kao u ostatku koda), stavke sa količinom i napomenama, ukupno. Ko je prihvatio/poslužio je AS-139 (F062), ovdje ga ne raditi.
- Lokal može imati mnogo porudžbina u 7 dana: ne učitavati sve odjednom (Supabase uz to tiho siječe na 1000 redova). Učitavati po stranicama sa „Učitaj još“, stabilno sortiranje (served_at, id), bez duplikata i preskakanja kad u međuvremenu stigne nova poslužena. Ako upit nema odgovarajući indeks (venue_id, served_at desc), dodati migraciju.
- Stranica otvorena poslije posluživanja mora pokazati i tek posluženu porudžbinu (bez zastarjelog keša rutera).
