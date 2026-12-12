# F083: Instagram, WhatsApp i Viber dugmad

**Milestone:** M8 — Landing stranica
**Estimated worker time:** 15 minutes
**Depends on:** F074

## Assertion IDs covered
- AS-017: Instagram dugme otvara Instagram profil platforme.
- AS-018: WhatsApp dugme otvara WhatsApp razgovor sa brojem platforme.
- AS-019: Viber dugme otvara Viber razgovor sa brojem platforme.

## Draft scope
- Linkovi iz src/config/site.ts
- wa.me i viber:// linkovi

## Files (approximate)
src/components/landing/social-buttons.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F083-clarification.md)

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
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Unit test sadržaja + Playwright provjera sekcije — pokriva:
  - AS-017: Instagram dugme otvara Instagram profil platforme.
  - AS-018: WhatsApp dugme otvara WhatsApp razgovor sa brojem platforme.
  - AS-019: Viber dugme otvara Viber razgovor sa brojem platforme.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
