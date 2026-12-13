# F031: Ugrađena galerija slika kategorija

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 45 minutes
**Depends on:** F028

## Assertion IDs covered
- AS-068: Vlasnik može izabrati sliku kategorije iz ugrađene galerije slika.
- AS-170: Slike u ugrađenoj galeriji kategorija su slobodne za komercijalnu upotrebu, a izvor svake slike je zapisan.

## Draft scope
- Pronaći na internetu slobodne slike (npr. Unsplash/Pexels licenca) za tipične kategorije: kafa, sokovi, pivo, kokteli, doručak, sendviči, pice, salate, deserti, glavna jela…
- Slike optimizovane (WebP) u public/galerija
- Fajl sa izvorom i licencom svake slike
- Izbor slike iz galerije u dijalogu kategorije

## Files (approximate)
public/galerija/*, public/galerija/IZVORI.md, src/components/panel/gallery-picker.tsx

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F031-clarification.md)

- Način: TypeScript skripta u scripts/ (tsx) ili statični fajlovi prema nacrtu
- Ponovljivost: Idempotentno: ponovno pokretanje ne pravi duplikate
- Tajni podaci: Iz .env, nikad u kodu
- Greške: Jasna poruka i izlaz sa kodom 1, bez djelimičnih podataka
- Izvor sadržaja: Prema nacrtu i funkcionalnim odlukama
- Prazno stanje: N/A
- Provjera: zod/tipovi nad ulaznim podacima
- Brzina: Nije bitna
- Pristup: Pokreće orkestrator/radnik; koristi admin klijent
- Šta se dira: scripts/ ili public/ prema nacrtu

### Follow-up decisions
- Ispis: Ispisuje sažetak bez tajnih vrijednosti
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Slike sa Unsplash ili Pexels (licenca dozvoljava komercijalnu upotrebu bez navođenja), 800px WebP, ~16 kategorija.
- public/galerija/IZVORI.md: fajl, autor, link, licenca.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Skripta se izvrši i rezultat je vidljiv u bazi/aplikaciji — pokriva:
  - AS-068: Vlasnik može izabrati sliku kategorije iz ugrađene galerije slika.
  - AS-170: Slike u ugrađenoj galeriji kategorija su slobodne za komercijalnu upotrebu, a izvor svake slike je zapisan.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.

## Napomena orkestratora (provjera nakon F030)
Storage politike `venue_images_*` na `storage.objects` provjeravaju vlasnika i folder, ali NE `private.venue_is_live()`. Dosljedno F114/F122: dodati `venue_is_live()` u owner granu svih četiri politike (nova migracija, primijeniti i na živu bazu), sa živim testom da vlasnik isključenog/odbijenog/pending lokala ne može upload/update/delete, a aktivni može. Superadmin grana ostaje.
