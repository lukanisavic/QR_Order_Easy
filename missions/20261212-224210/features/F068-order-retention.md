# F068: Automatsko brisanje porudžbina starijih od 7 dana

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 15 minutes
**Depends on:** F067

## Assertion IDs covered
- AS-141: Detalji porudžbina starijih od 7 dana se automatski brišu.

## Draft scope
- pg_cron posao jednom dnevno
- Statistika ostaje netaknuta

## Files (approximate)
supabase/migrations/*_retention_cron.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)

---

## Clarified implementation (from clarifications/F068-clarification.md)

- Način: Supabase Cron (pg_cron) u SQL migraciji
- Raspored: Jednom dnevno u 02:00 UTC
- Maks. trajanje: < 1 min (batch brisanje)
- Greške: Posao se ponavlja sutradan; greška vidljiva u cron.job_run_details
- Istorija posla: cron.job_run_details se čisti (starije od 7 dana)
- Prazno stanje: Ništa za brisanje → posao završi bez greške
- Šta se briše: Samo porudžbine/pozivi stariji od 7 dana; statistika ostaje
- Brzina: Ne blokira rad lokala (02:00 UTC)
- Pristup: Izvršava baza (postgres uloga); niko iz aplikacije
- Šta se dira: Nova migracija sa cron.schedule

### Follow-up decisions
- Vremenska zona: Raspored u UTC, statistika po Europe/Podgorica
- Imenovanje: Kod engleski, rute/tekstovi srpski (Conventions)
- Testabilnost: Logika izdvojena u src/lib čiste funkcije
- Pristupačnost: Osnovno: labeli na poljima, fokus vidljiv (WCAG nije prioritet, R1-15)
- Commit: Jedan commit `F<NNN>: <naslov>` na kraju
- pg_cron posao `delete-old-orders` svaki dan u 02:00 UTC: briše orders (i stavke kaskadno) i service_requests starije od 7 dana.
- Statistika (daily_*) se ne dira.
- Funkcionalne odluke korisnika koje se tiču ovog dijela: clarifications/FUNKCIONALNE-ODLUKE.md (obavezno pročitati).

## Definition of done

- **Primary success test:** Integracioni test: stari redovi obrisani, novi i statistika ostaju — pokriva:
  - AS-141: Detalji porudžbina starijih od 7 dana se automatski brišu.
- **Failure test:** Test za svaku granu greške (neispravan unos, zabranjen pristup, mreža)
- **Manual verification:** Kratak scenario od 3 koraka u handoff-u, izvršen na lokalnom serveru
- **Side-effect verification:** Test da drugi lokal/uloga nije pogođen i da nijedna druga tabela/stranica nije izmijenjena
- **Evidence artifact:** Izlaz testova + pokrivenost (+ screenshot za ekrane) u handoff-u

## Pravilo (M3 scrutiny #5)
Svaka stranica pod /panel, /osoblje ili /admin koja učitava podatke MORA sama pozvati requireRole ili biti omotana u `PageGuard` (src/components/auth/page-guard.tsx, F131); test `tests/unit/AS-037-page-guards.test.ts` to provjerava za svaki page.tsx.
