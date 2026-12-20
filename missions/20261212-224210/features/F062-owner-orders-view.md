# F062: Vlasnik vidi porudžbine i ko je radio

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F057, F027, F059, F060, F061

## Assertion IDs covered
- AS-138: Vlasnik ima pristup svemu što ima zaposleni: aktivnim porudžbinama, istoriji, pregledu stolova i dostupnosti proizvoda.
- AS-139: Vlasnik vidi koji zaposleni je prihvatio, a koji poslužio porudžbinu.

## Draft scope
- Panel vlasnika uključuje iste ekrane kao osoblje
- Prikaz ko je prihvatio i ko je poslužio

## Files (approximate)
src/app/panel/porudzbine/*

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F062-clarification.md)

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
  - AS-138: Vlasnik ima pristup svemu što ima zaposleni: aktivnim porudžbinama, istoriji, pregledu stolova i dostupnosti proizvoda.
  - AS-139: Vlasnik vidi koji zaposleni je prihvatio, a koji poslužio porudžbinu.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Napomena orkestratora (F027)
Link „Porudžbine“ u bočnoj navigaciji vodi na `/panel/porudzbine` koja još ne postoji. Ovaj feature mora napraviti tu stranicu (sa PageGuard) na toj putanji.

## Napomena orkestratora (F100)
`orders.table_id` može biti NULL (sto obrisan); naziv stola je u `orders.table_name`. Prikazi istorije/statistike koriste `table_name` kada je `table_id` NULL.

## Dopuna orkestratora (2026-12-20, M5 scrutiny 2. prolaz, FU-15)
- AS-139: prvo provjeriti (nije potvrđeno izvršavanjem) može li zaposleni sam promijeniti svoj display_name u prazan ili tuđi prije prihvatanja porudžbine. Ako može, zatvoriti na serveru (RLS/kolona/trigger) i dodati test. Test mora provjeriti i stvarnu vrijednost served_by_name.
