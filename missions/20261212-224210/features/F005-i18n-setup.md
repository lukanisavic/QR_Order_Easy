# F005: Višejezičnost (next-intl) — srpski podrazumijevano

**Milestone:** M1 — Temelj
**Estimated worker time:** 30 minutes
**Depends on:** F001

## Assertion IDs covered
- AS-162: Paneli superadmina, vlasnika i osoblja su podrazumijevano na srpskom.
- AS-002: Landing stranica se podrazumijevano prikazuje na srpskom jeziku.

## Draft scope
- next-intl bez prefiksa u adresi; jezik u kolačiću
- Fajlovi poruka: sr (podrazumijevano) i en — za landing i panele; meni gosta samo sr
- Pomoćna komponenta za izbor jezika

## Files (approximate)
src/i18n/*, messages/sr.json, messages/en.json

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F005-clarification.md)

- Način podešavanja: Zvanična komanda/paket prema tech-decisions, minimalna konfiguracija
- Gdje stoji konfiguracija: U korijenu projekta / src/lib prema File layout iz tech-decisions
- Tajni podaci: Samo iz .env; ništa tajno u kodu ni u gitu
- Šta kada nedostaje env varijabla: Jasna greška pri pokretanju sa imenom varijable (bez vrijednosti)
- Greške: Neočekivane greške u Sentry, korisniku razumljiva poruka
- Prazno stanje: N/A za podešavanje
- Provjera unosa: zod gdje postoji unos; tipovi strogo
- Brzina: Bez uticaja na brzinu stranica
- Pristup: Prema ulozi iz ugovora; ovaj dio ne otvara nove javne podatke
- Šta se dira: Novi fajlovi ovog dijela (src/i18n/*) + package.json/.env.example po potrebi

### Follow-up decisions
- Verzije: Prema tech-decisions (provjereno 2026-12-12)
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- next-intl bez prefiksa u URL-u; jezik u kolačiću `NEXT_LOCALE` (sr podrazumijevano, en).
- messages/sr.json i messages/en.json; meni gosta uvijek sr.
- Srpski = latinica, ijekavica (crnogorski izgovor).
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Komanda/test koji dokazuje da podešavanje radi (build + probni test) — pokriva:
  - AS-162: Paneli superadmina, vlasnika i osoblja su podrazumijevano na srpskom.
  - AS-002: Landing stranica se podrazumijevano prikazuje na srpskom jeziku.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
