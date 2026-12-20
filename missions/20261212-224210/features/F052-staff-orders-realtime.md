# F052: Aktivne porudžbine uživo

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 45 minutes
**Depends on:** F051, F046

## Assertion IDs covered
- AS-122: Nova porudžbina se pojavljuje u panelu osoblja u roku od 2 sekunde, bez osvježavanja stranice.
- AS-123: Porudžbina u panelu prikazuje naziv stola, stavke, količine, napomene i ukupnu cijenu.

## Draft scope
- Supabase Realtime pretplata na porudžbine lokala
- Kartica porudžbine: sto, stavke, količine, napomene, ukupno

## Files (approximate)
src/components/staff/order-board.tsx, src/lib/realtime/*

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F052-clarification.md)

- Način: Server komponenta za čitanje + Server Actions za izmjene (zod + provjera uloge), klijentske komponente samo za interakciju
- Oblik podataka: Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal
- Gdje živi stanje: Lista u klijentskom stanju, inicijalno sa servera, ažurira se iz Realtime događaja; pri ponovnom spajanju ponovo učitava
- Prikazana stanja: Učitavanje (skeleton), prazno, greška, uspjeh (toast)
- Greške: Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry
- Prazno stanje: Kratka poruka + dugme za prvu akciju
- Provjera unosa: zod šema dijeljena između forme i servera
- Brzina: Događaj vidljiv < 2 s (AS-122/132)
- Pristup: Prema ugovoru: provjera uloge i venue_id na serveru + RLS
- Ekrani (responsive): Mobilni (375 px), tablet i desktop

### Follow-up decisions
- Prekid veze: Oznaka „Veza prekinuta“ + automatsko ponovno spajanje i učitavanje
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Supabase Realtime postgres_changes na orders i service_requests filtrirano po venue_id (RLS važi za authenticated).
- Pri ponovnom spajanju (reconnect) ponovo se učitava lista; oznaka „Veza prekinuta“ dok nema veze.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Integracioni/Playwright test sa dva konteksta (promjena stiže < 2 s) — pokriva:
  - AS-122: Nova porudžbina se pojavljuje u panelu osoblja u roku od 2 sekunde, bez osvježavanja stranice.
  - AS-123: Porudžbina u panelu prikazuje naziv stola, stavke, količine, napomene i ukupnu cijenu.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (2026-12-20)
- Osnovu panela (tabovi) je napravio F051; tab „Aktivne“ je /osoblje. Odjava mora ostati dostupna i kad ima porudžbina.
- Razmjena sesije: Realtime mora raditi i poslije osvježavanja tokena (dug rad panela), i pri povratku taba iz pozadine ponovo učitati listu.
- Porudžbina stiže sa svim stavkama (nikad kartica bez stavki); lista bez duplikata i najstarija čeka prva, osim ako FUNKCIONALNE-ODLUKE.md kaže drugačije.
- e2e mjeri stvarno vrijeme od potvrde gostu do pojave kartice (< 2 s) i provjerava da zaposleni drugog lokala ne vidi ništa.
- U CI se pali e2e testovi sada vide u javnim anotacijama (`/check-runs/<job id>/annotations`).
