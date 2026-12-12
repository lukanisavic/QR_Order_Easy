# F079: Cijena, proba i način plaćanja

**Milestone:** M8 — Landing stranica
**Estimated worker time:** 30 minutes
**Depends on:** F074

## Assertion IDs covered
- AS-010: Sekcija cijena prikazuje jedan plan sa mjesečnom cijenom u eurima.
- AS-011: Sekcija cijena navodi 30 dana besplatne probe.
- AS-012: Landing navodi da se pretplata ne plaća u aplikaciji, već dogovorom preko telefona, emaila ili Instagrama.

## Draft scope
- Jedan plan: mjesečna cijena u eurima (iznos u jednom konfiguracionom fajlu)
- 30 dana besplatno
- Plaćanje dogovorom: telefon, email, Instagram

## Files (approximate)
src/components/landing/pricing.tsx, src/config/site.ts

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F079-clarification.md)

- Način: Statička server komponenta; animacije/interakcija u malim klijentskim komponentama
- Oblik podataka: Tipovi iz database.types.ts; podaci se uzimaju samo za trenutni lokal
- Tekstovi: U messages/sr.json i en.json (AS-002/003)
- Prikazana stanja: Učitavanje (skeleton), prazno, greška, uspjeh (toast)
- Greške: Poruka na jeziku korisnika uz polje/toast; neočekivano u Sentry
- Prazno stanje: Kratka poruka + dugme za prvu akciju
- Provjera unosa: zod šema dijeljena između forme i servera
- Brzina: Landing LCP < 2,5 s; animacije ne blokiraju prikaz
- Pristup: Javno
- Ekrani (responsive): Mobilni (375 px), tablet i desktop

### Follow-up decisions
- Jezik: sr podrazumijevano, prekidač EN, izbor u kolačiću
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Cijena iz NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR (15 €/mjesečno).
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit test sadržaja + Playwright provjera sekcije — pokriva:
  - AS-010: Sekcija cijena prikazuje jedan plan sa mjesečnom cijenom u eurima.
  - AS-011: Sekcija cijena navodi 30 dana besplatne probe.
  - AS-012: Landing navodi da se pretplata ne plaća u aplikaciji, već dogovorom preko telefona, emaila ili Instagrama.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
