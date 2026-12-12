# F048: Status porudžbine uživo za gosta

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 30 minutes
**Depends on:** F047

## Assertion IDs covered
- AS-111: Gost vidi status svake svoje porudžbine kako se mijenja, bez osvježavanja stranice.
- AS-112: Kada osoblje odbije porudžbinu, gost vidi status „Odbijeno“ i razlog odbijanja.

## Draft scope
- Supabase Realtime pretplata (ili kratko osvježavanje) za porudžbine uređaja
- Prikaz statusa i razloga odbijanja

## Files (approximate)
src/components/guest/my-orders.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F048-clarification.md)

- Način: Server-rendered stranica + male klijentske komponente; podaci gosta samo preko RPC funkcija sa tokenom stola
- Oblik podataka: Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal
- Gdje živi stanje: Baza je izvor istine; lokalno stanje forme u react-hook-form; nakon izmjene revalidatePath
- Prikazana stanja: Učitavanje (skeleton), prazno, greška, uspjeh (toast)
- Greške: Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry
- Prazno stanje: Kratka poruka + dugme za prvu akciju
- Provjera unosa: zod šema dijeljena između forme i servera
- Brzina: Meni < 3 s na 4G (AS-119); akcije gosta < 1 s
- Pristup: Gost bez naloga; samo podaci tog stola/uređaja preko security definer RPC
- Ekrani: Prvo mobilni (375 px), radi i na tabletu/desktopu

### Follow-up decisions
- Jezik: Sav tekst gosta na srpskom (AS-116/117)
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Osvježavanje statusa preko RPC-a na svakih 3 s dok je stranica vidljiva (anon nema Realtime pristup tabelama zbog RLS-a); pauza kada je tab sakriven.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit testovi komponenti + Playwright tok na mobilnom profilu — pokriva:
  - AS-111: Gost vidi status svake svoje porudžbine kako se mijenja, bez osvježavanja stranice.
  - AS-112: Kada osoblje odbije porudžbinu, gost vidi status „Odbijeno“ i razlog odbijanja.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
