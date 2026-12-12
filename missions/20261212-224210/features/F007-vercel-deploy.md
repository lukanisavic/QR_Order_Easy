# F007: Objava na Vercel sa GitHub-a

**Milestone:** M1 — Temelj
**Estimated worker time:** 15 minutes
**Depends on:** F001

## Assertion IDs covered
- AS-168: Aplikacija je objavljena na Vercel adresi i automatski se ponovo objavljuje nakon izmjene na glavnoj grani.

## Draft scope
- Povezivanje GitHub repozitorija sa Vercel projektom
- Env varijable na Vercelu
- Push na main automatski objavljuje

## Files (approximate)
README.md (sekcija objave)

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F007-clarification.md)

- Način podešavanja: Zvanična komanda/paket prema tech-decisions, minimalna konfiguracija
- Gdje stoji konfiguracija: U korijenu projekta / src/lib prema File layout iz tech-decisions
- Tajni podaci: Samo iz .env; ništa tajno u kodu ni u gitu
- Šta kada nedostaje env varijabla: Jasna greška pri pokretanju sa imenom varijable (bez vrijednosti)
- Greške: Neočekivane greške u Sentry, korisniku razumljiva poruka
- Prazno stanje: N/A za podešavanje
- Provjera unosa: zod gdje postoji unos; tipovi strogo
- Brzina: Bez uticaja na brzinu stranica
- Pristup: Prema ulozi iz ugovora; ovaj dio ne otvara nove javne podatke
- Šta se dira: Novi fajlovi ovog dijela (README.md (sekcija objave)) + package.json/.env.example po potrebi

### Follow-up decisions
- Verzije: Prema tech-decisions (provjereno 2026-12-12)
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- Vercel projekat `qr-order-easy` preko CLI sa VERCEL_TOKEN; Git integracija sa github.com/lukanisavic/QR_Order_Easy, produkcija = main.
- Sve env varijable iz .env (osim VERCEL_TOKEN, SUPABASE_ACCESS_TOKEN, SUPERADMIN_*) se postavljaju na Vercel za Production i Preview.
- Rezultat: javna *.vercel.app adresa upisana u README i u .env kao NEXT_PUBLIC_SITE_URL.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Komanda/test koji dokazuje da podešavanje radi (build + probni test) — pokriva:
  - AS-168: Aplikacija je objavljena na Vercel adresi i automatski se ponovo objavljuje nakon izmjene na glavnoj grani.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
