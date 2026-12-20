# F057: Pomjeranje statusa i usklađivanje panela

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F056

## Assertion IDs covered
- AS-131: Status porudžbine se može pomjeriti samo na sljedeći korak redom Primljeno → U pripremi → Spremno → Posluženo, ne unazad.
- AS-132: Promjena statusa koju napravi jedan zaposleni vidi se u ostalim otvorenim panelima tog lokala u roku od 2 sekunde.

## Draft scope
- Jedno dugme za sljedeći status
- Promjene drugih zaposlenih stižu uživo

## Files (approximate)
src/components/staff/order-actions.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F057-clarification.md)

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
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Integracioni/Playwright test sa dva konteksta (promjena stiže < 2 s) — pokriva:
  - AS-131: Status porudžbine se može pomjeriti samo na sljedeći korak redom Primljeno → U pripremi → Spremno → Posluženo, ne unazad.
  - AS-132: Promjena statusa koju napravi jedan zaposleni vidi se u ostalim otvorenim panelima tog lokala u roku od 2 sekunde.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

- Napomena orkestratora (2026-12-17, iz F050): promjene statusa ISKLJUČIVO preko rpc public.set_order_status(order_id, new_status, reason) (migracija 20261217140000; trigger odbija preskakanje/vraćanje/izlaz iz završenog statusa; odbijanje traži razlog 1–300 znakova). Mapirati ključeve grešaka (npr. not_found) u srpski tekst. Pravila u src/lib/orders/status.ts.

## Dopuna orkestratora (2026-12-20, M5 UX)
- Serverska pravila su već potvrđena (razlog odbijanja obavezan; nema preskakanja ni vraćanja statusa). Ovdje pokriti stranu osoblja u ekranu za AS-130/AS-131, uključujući poruku kad server odbije jer je drugi zaposleni već promijenio status.

## Dopuna orkestratora (2026-12-20, iz pregleda F052) — pouzdanost liste u staff-orders-provider.tsx (od F054 stanje i pretplata su tamo)
- Trka 1: `reload` koji je krenuo prije nove porudžbine a završio poslije nje prepiše listu i porudžbina nestane s ekrana do sljedećeg događaja. Trka 2: dva `fetchOrderById` za istu porudžbinu mogu stići obrnutim redom pa stariji status prepiše noviji. Riješiti (npr. redni broj zahtjeva / ponovno učitavanje kad je tokom reload-a stigao događaj) i pokriti testom oba redosljeda.
- Rezervno tiho učitavanje liste (na 30 s dok je tab vidljiv), da porudžbina stigne i kad Realtime tiho prestane da radi. Tiho učitavanje koje više puta uzastopno ne uspije mora prikazati oznaku o prekidu veze.

## Dopuna orkestratora (2026-12-20, iz pregleda F056)
- `applyOrder` (odgovor akcije) ulazi u isto pravilo redosljeda kao Realtime i reload: stariji podatak nikad ne prepisuje noviji status. Status ide samo naprijed, pa se može porediti i po redu statusa.
- Ako drugi zaposleni obradi porudžbinu dok je kod ovog otvoren dijalog za odbijanje, dijalog sada nestane bez objašnjenja (OrderActions se ukloni). Prikazati poruku da je porudžbinu već obradio neko drugi.
- Proširiti postojeće src/lib/staff/order-actions.ts i src/app/osoblje/actions.ts; ne praviti drugi put do set_order_status. Provjeriti i served_by/served_by_name pri „Posluženo“.
