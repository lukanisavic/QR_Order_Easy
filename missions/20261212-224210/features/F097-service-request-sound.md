# F097: Poseban zvuk za poziv konobara i plaćanje

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 15 minutes
**Depends on:** F054, F058

## Assertion IDs covered
- AS-179: Poziv konobara i zahtjev za plaćanje puštaju drugačiji zvuk od zvuka nove porudžbine.

## Draft scope
- Drugi sopstveni zvuk u public/zvuk/
- Ista podešavanja jačine i uključenosti kao za porudžbine
- Ako je dio ovoga već urađen u roditeljskom dijelu, dopuniti samo ono što nedostaje i dodati testove.

## Notes for clarification
- Dodato nakon odobrenja iz funkcionalnih odluka korisnika (clarifications/FUNKCIONALNE-ODLUKE.md).
- MCP at run: Supabase MCP ako dio mijenja šemu ili RPC funkcije

---

## Clarified implementation (naslijeđeno od F054)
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
- Web Audio API; sopstveni kratki zvuk (generisan, bez licence) u public/zvuk/.
- Browser zahtijeva klik: dugme „Uključi zvuk“, ikona precrtanog zvučnika dok zvuk nije aktiviran.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** unit + integracioni test (i Playwright za ekrane) — pokriva:
  - AS-179: Poziv konobara i zahtjev za plaćanje puštaju drugačiji zvuk od zvuka nove porudžbine.
- **Failure test:** test za odbijanje neispravnog unosa / zabranjenog stanja
- **Manual verification:** kratak scenario od 3 koraka u handoff-u
- **Side-effect verification:** postojeći testovi roditeljskog dijela i dalje prolaze
- **Evidence artifact:** izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (2026-12-21)
- Postoji: `src/lib/sound/engine.ts` (jedan AudioContext, jedan GainNode, jedan učitani zvuk), `play(kind)` sa vrstama order/waiter/pay_card/pay_cash (F058), provider već poziva `play(kind)` za nove pozive. Dodati drugi zvuk kroz ISTI motor i isti GainNode, bez drugog AudioContext-a.
- Zvuk napraviti sam (generisan WAV, bez tuđih fajlova i licenci): kratak (< 1,5 s), jasno drugačiji od nove porudžbine (npr. drugačija visina/ritam), slične jačine, mala veličina fajla. Poziv konobara i plaćanje mogu dijeliti isti zvuk.
- Aktivacija (klik) učitava oba zvuka. Ako drugi ne uspije da se učita, zvuk porudžbina i dalje radi, a pozivi se tada čuju zvukom porudžbine (nikad tišina); oznaka „zvuk uključen“ ostaje tačna. Isključen zvuk i jačina važe za oba.
- Porudžbina i poziv u istom trenutku: čuju se oba, ali bez nagomilavanja kad stigne mnogo događaja odjednom.
- Testovi AS-179: koji bafer se pušta za koju vrstu, mute/jačina za poziv, neuspjelo učitavanje drugog zvuka, zatečeni pozivi ne sviraju. Provjeriti da je WAV ispravan (zaglavlje, trajanje).
