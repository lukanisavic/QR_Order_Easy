# F173: Zaključati URL slika kategorija i proizvoda (follow-up F171)

**Milestone:** M7
**Estimated worker time:** 30 minutes
**Depends on:** F172
**Tag:** [CLARIFIED-AUTO] (nasljeđuje clarification F065/F171)

## Assertion IDs covered
- AS-067, AS-068 (slike kategorija: upload ili ugrađena galerija)
- AS-156 (isti obrazac zaštite kao logo)

## Problem (iz F171 handoff-a)
`categories.image_url` (i moguće kolone slika proizvoda, ako postoje) vlasnik može direktnim PostgREST update-om
postaviti na proizvoljan URL (npr. `https://evil.example/x.png`), pa ga gost učita. Isti propust koji je F171 zatvorio za `venues.logo_url`.

## Draft scope
- Kroz Supabase MCP popisati sve kolone sa URL-om slike (categories, products, ostalo) i SVE postojeće ne-null vrijednosti na live bazi.
- Odrediti dozvoljene oblike iz koda: sopstveni Storage (`venue-images/<venue_id>/categories/...` tačan obrazac iz koda uploada) i URL-ovi/putanje ugrađene galerije (AS-068/AS-170) tačno onako kako ih aplikacija upisuje.
- CHECK constraint (ili guard trigger ako CHECK ne može vidjeti venue_id) koji dozvoljava samo null, sopstveni Storage tog lokala i galeriju. Ako neki postojeći red ne prolazi: NE brisati podatke; koristiti NOT VALID i to zapisati u handoff.
- http i https (CI lokalni Supabase radi na http), kao u F171.
- Live test (`uniqueSuffix()`, live-fixtures): vlasnikov direktni update na evil URL, tuđi lokal, drugi bucket, `javascript:` → odbijeno; sopstveni upload URL, galerija i null → prihvaćeno. Dokaz da test pada prije migracije.
- Postojeći e2e/seed (demo lokal AS-164) koji upisuju slike moraju i dalje raditi; popraviti fixture ako upisuju `data:` ili tuđe URL-ove.
- Migracija u repo = tačno ono što je primijenjeno live (jedan unos u istoriji; ne ostavljati placeholder migracije).

## Definition of done
- Constraint/guard primijenjen live i u repo, live test zelen, puni suite + CI zeleni, nema zaostalih test podataka.
