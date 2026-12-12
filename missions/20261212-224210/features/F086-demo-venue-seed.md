# F086: Demo lokal za isprobavanje

**Milestone:** M9 — Završno: demo, testovi, brzina, objava
**Estimated worker time:** 30 minutes
**Depends on:** F031, F063, F034

## Assertion IDs covered
- AS-164: Postoji demo lokal sa kategorijama sa slikama, proizvodima, stolovima, nalogom vlasnika i nalogom zaposlenog za isprobavanje.

## Draft scope
- Skripta: lokal „Demo Caffe“, kategorije sa slikama, ~25 proizvoda, 6 stolova
- Nalog demo vlasnika i demo zaposlenog
- Pokretanje skripte na Supabase projektu

## Files (approximate)
scripts/seed-demo.ts

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F086-clarification.md)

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
- Skripta idempotentna (može se pokrenuti više puta); sadržaj prema funkcionalnim odlukama.
- Demo lozinke se čitaju iz .env (DEMO_OWNER_PASSWORD, DEMO_STAFF_PASSWORD) ili se generišu i ispisuju jednom.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Skripta se izvrši i rezultat je vidljiv u bazi/aplikaciji — pokriva:
  - AS-164: Postoji demo lokal sa kategorijama sa slikama, proizvodima, stolovima, nalogom vlasnika i nalogom zaposlenog za isprobavanje.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u
