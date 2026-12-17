# F046: Slanje porudžbine (serverska provjera)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 45 minutes
**Depends on:** F045, F011

## Assertion IDs covered
- AS-108: Gost ne može poslati praznu korpu.
- AS-109: Nakon slanja porudžbine gost vidi potvrdu, a korpa se prazni.
- AS-118: Meni ne nudi plaćanje u aplikaciji.
- AS-120: Slanje porudžbine sa proizvodom koji je u međuvremenu postao nedostupan se odbija i gostu se kaže koji proizvod nije dostupan.
- AS-121: Cijene u porudžbini računa server iz baze; izmijenjena cijena poslata sa uređaja gosta se ne prihvata.
- AS-077: Promjena cijene proizvoda ne mijenja cijenu na već poslatim porudžbinama.
- AS-078: Brisanje proizvoda ne mijenja stavke već poslatih porudžbina (naziv i cijena ostaju).

## Draft scope
- Serverska funkcija prima samo id proizvoda, količine i napomene
- Cijene i nazivi se kopiraju iz baze u stavke
- Odbija praznu korpu, nedostupne proizvode, neaktivan sto i isključen lokal
- Bez ikakvog plaćanja

## Files (approximate)
src/app/m/[token]/actions.ts, supabase/migrations/*_submit_order.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F046-clarification.md)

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

- **Primary success test:** Unit testovi logike + integracioni test protiv Supabase — pokriva:
  - AS-108: Gost ne može poslati praznu korpu.
  - AS-109: Nakon slanja porudžbine gost vidi potvrdu, a korpa se prazni.
  - AS-118: Meni ne nudi plaćanje u aplikaciji.
  - AS-120: Slanje porudžbine sa proizvodom koji je u međuvremenu postao nedostupan se odbija i gostu se kaže koji proizvod nije dostupan.
  - AS-121: Cijene u porudžbini računa server iz baze; izmijenjena cijena poslata sa uređaja gosta se ne prihvata.
  - AS-077: Promjena cijene proizvoda ne mijenja cijenu na već poslatim porudžbinama.
  - AS-078: Brisanje proizvoda ne mijenja stavke već poslatih porudžbina (naziv i cijena ostaju).
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Napomena orkestratora (F032, AS-076)
Sve cijene prikazivati isključivo preko `formatPrice` iz `src/lib/format/price.ts` (format „3,50 €“).

## Napomena orkestratora (F100)
Pri kreiranju porudžbine popuniti `orders.table_name` trenutnim nazivom stola (u istoj DB funkciji/triggeru koja kreira porudžbinu), da istorija ostane čitljiva i poslije brisanja stola. Test.

## Dodatne tvrdnje (M4 scrutiny #6 — gostova polovina)
- AS-092 (porudžbina na neaktivan sto se odbija na serveru)
Ove tvrdnje ostaju ne-zelene dok ovaj feature ne doda test sa stvarnom gostovom rutom (anon, bez service ključa).

- Napomena orkestratora (2026-12-17, iz F045): napomena stavke ≤200 znakova sada se provjerava samo u src/lib/guest/cart.ts; u F046 uvesti dijeljenu zod šemu (forma + server) i serversku provjeru dužine.
