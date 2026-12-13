# F035: Stabilan token i QR adresa stola

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F034

## Assertion IDs covered
- AS-085: Svaki sto ima jedinstven QR kod koji sadrži stabilan token.
- AS-086: Promjena naziva stola, cijena ili menija ne mijenja adresu u QR kodu.
- AS-096: QR kodovi se generišu unutar aplikacije, bez poziva spoljnog QR servisa.

## Draft scope
- Token se pravi jednom pri kreiranju stola (nasumičan, nepogodiv)
- Adresa: <sajt>/m/<token>
- QR se crta lokalno bibliotekom qrcode

## Files (approximate)
src/lib/qr/*, src/components/panel/table-qr.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F035-clarification.md)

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
- Token: 22 znaka base62 iz crypto.getRandomValues; nikad se ne mijenja.
- Adresa: ${NEXT_PUBLIC_SITE_URL}/m/<token>; QR crta biblioteka qrcode lokalno (nivo korekcije M).
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit testovi logike + integracioni test protiv Supabase — pokriva:
  - AS-085: Svaki sto ima jedinstven QR kod koji sadrži stabilan token.
  - AS-086: Promjena naziva stola, cijena ili menija ne mijenja adresu u QR kodu.
  - AS-096: QR kodovi se generišu unutar aplikacije, bez poziva spoljnog QR servisa.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.
