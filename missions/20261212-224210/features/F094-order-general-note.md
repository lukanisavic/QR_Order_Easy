# F094: Opšta napomena za cijelu porudžbinu

**Milestone:** M6 — Panel osoblja uživo
**Estimated worker time:** 30 minutes
**Depends on:** F046, F052

## Assertion IDs covered
- AS-174: Gost može uz porudžbinu dodati jednu opštu napomenu za cijelu porudžbinu, dužine do 200 znakova.
- AS-175: Opšta napomena porudžbine se prikazuje osoblju uz tu porudžbinu.

## Draft scope
- Kolona orders.note (≤200), polje u korpi ispod stavki
- submit_order prima i čuva opštu napomenu
- Prikaz napomene na kartici porudžbine u panelu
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
  - AS-174: Gost može uz porudžbinu dodati jednu opštu napomenu za cijelu porudžbinu, dužine do 200 znakova.
  - AS-175: Opšta napomena porudžbine se prikazuje osoblju uz tu porudžbinu.
- **Failure test:** test za odbijanje neispravnog unosa / zabranjenog stanja
- **Manual verification:** kratak scenario od 3 koraka u handoff-u
- **Side-effect verification:** postojeći testovi roditeljskog dijela i dalje prolaze
- **Evidence artifact:** izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Dopuna orkestratora (2026-12-20)
- Veći dio već postoji, NE praviti ponovo: kolona `orders.note` (CHECK ≤200), `submit_order(p_note)` sa `note_too_long`, polje `order-note-input` u korpi (guest-menu-cart.tsx), čuvanje po stolu, prikaz na kartici (order-board.tsx), u istoriji i kod gosta (my-orders.tsx). Provjeriti svaki dio, dopuniti samo što nedostaje. Migracija samo ako se nađe stvarna rupa.
- Nijedan test trenutno ne nosi oznake AS-174 / AS-175. Obavezno:
  - živi test submit_order: tačno 200 znakova prolazi, 201 odbijen i porudžbina nije upisana; znakovi sa kvačicama i emoji broje se isto u formi i u bazi; samo razmaci → bez napomene;
  - forma: ne da više od 200, brojač/poruka je jasna, napomena ostaje u polju kad slanje ne uspije, briše se poslije uspjeha;
  - e2e (gost, oba projekta): gost upiše napomenu za cijelu porudžbinu i napomenu na stavci → osoblje uživo vidi obje, svaku na svom mjestu; porudžbina bez napomene ne prikazuje prazno polje;
  - napomena sa HTML-om i prelomom reda prikazuje se kao običan tekst, a duga riječ bez razmaka ne širi karticu na 375 px.
- Novi gostov e2e dodati u REQUIRED_SPECS.
