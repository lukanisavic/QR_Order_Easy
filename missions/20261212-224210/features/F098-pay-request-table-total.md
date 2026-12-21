# F098: Ukupan iznos stola kod zahtjeva za plaćanje

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F058, F059

## Assertion IDs covered
- AS-180: Zahtjev za plaćanje u panelu osoblja prikazuje ukupan iznos posluženih porudžbina tog stola od trenutka kada je sto posljednji put postao slobodan.

## Draft scope
- Zbir posluženih porudžbina stola od posljednjeg trenutka kada je sto postao slobodan
- Prikaz „Ukupno: 23,50 €“ na kartici zahtjeva za plaćanje
- Ako je dio ovoga već urađen u roditeljskom dijelu, dopuniti samo ono što nedostaje i dodati testove.

## Notes for clarification
- Dodato nakon odobrenja iz funkcionalnih odluka korisnika (clarifications/FUNKCIONALNE-ODLUKE.md).
- MCP at run: Supabase MCP ako dio mijenja šemu ili RPC funkcije

---

## Clarified implementation (naslijeđeno od F058)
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

- **Primary success test:** unit + integracioni test (i Playwright za ekrane) — pokriva:
  - AS-180: Zahtjev za plaćanje u panelu osoblja prikazuje ukupan iznos posluženih porudžbina tog stola od trenutka kada je sto posljednji put postao slobodan.
- **Failure test:** test za odbijanje neispravnog unosa / zabranjenog stanja
- **Manual verification:** kratak scenario od 3 koraka u handoff-u
- **Side-effect verification:** postojeći testovi roditeljskog dijela i dalje prolaze
- **Evidence artifact:** izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Napomena orkestratora (F032, AS-076)
Sve cijene prikazivati isključivo preko `formatPrice` iz `src/lib/format/price.ts` (format „3,50 €“).

## Dopuna orkestratora (2026-12-21)
- Kartica zahtjeva za plaćanje (`src/components/staff/service-request-card.tsx`, vrste pay_card i pay_cash) prikazuje iznos preko `formatPrice`. Kod poziva konobara iznosa nema.
- „Od kada je sto posljednji put postao slobodan“ (AS-136, F059): sto je slobodan kad nema aktivnih porudžbina (pending/accepted/preparing/ready) ni otvorenih poziva. Iznos = zbir posluženih porudžbina tog stola (`table_id`) posluženih poslije posljednjeg takvog trenutka. Odbijene se ne računaju. Porudžbine koje još nisu poslužene ne ulaze u iznos, ali kartica jasno kaže da ih ima (npr. „+ 1 porudžbina još nije poslužena“), da konobar ne naplati manje.
- Računati na serveru (jedan upit/RPC, samo lokal korisnika, RLS), u centima po `price_snapshot × quantity`, kao `orderTotalCents`. Ne skupljati u browseru sve porudžbine stola.
- Testovi (živi + unit) za scenarije: dvije poslužene pa plaćanje → zbir obje; sto oslobođen (sve posluženo, plaćanje riješeno) pa novi gosti → stari iznos se ne računa; odbijena se ne računa; neposlužena se ne računa, a pokazuje se napomena; drugi sto i drugi lokal ne utiču; dva zahtjeva za plaćanje istog stola pokazuju isti iznos; iznos se osvježi kad za vrijeme otvorenog zahtjeva još jedna porudžbina bude poslužena.
- E2E: gost naruči, osoblje posluži, gost zatraži plaćanje → osoblje vidi tačan iznos (mobilni i desktop).
