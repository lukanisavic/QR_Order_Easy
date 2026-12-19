# Handoff: F154 — Pravi e2e testovi stranice gosta, i na mobilnom

## Status
COMPLETE

## Assertions covered
AS-048: PASS — lokalno desktop-chromium i pixel-7: gost prije (meni), tokom (guest-disabled), poslije (isti token, meni); isključenje/uključenje kroz superadmin UI
AS-066: PASS — vlasnik pomjera kategorije kroz UI, gost poslije vidi novi redosljed, pa vraćen prvobitni
AS-075: PASS — vlasnik sakriva/vraća proizvode kroz UI; gost prije, tokom (nema Kafe), poslije (ponovo vidljiva)
AS-093: PASS — vlasnik deaktivira/aktivira QR kroz UI; gost: prije meni, tokom guest-inactive, poslije isti token radi
AS-099: PASS — kartice sa slikom, slika se učitala (complete i naturalWidth > 0), nema placeholdera
AS-101: PASS — kategorija sa svim sakrivenim i prazna kategorija se ne vide; kategorija koju vlasnik isprazni sakrivanjem nestaje i vraća se
AS-116: PASS — sa NEXT_LOCALE=en: tri stranice greške, meni, prazna i puna korpa, potvrda porudžbine i Moje porudžbine ostaju na srpskom
AS-117: PASS — nema select/combobox/radiogroup/menu/tab/switch/hreflang/[lang] elementa ni teksta/atributa sa jezikom na svim ovim ekranima
AS-100 (e2e dopuna): PASS — lokal sa dvije kategorije; klik prikazuje samo njene proizvode (test_AS_100_two_categories_...)

## Files changed
tests/e2e/AS-154-guest-route-reopen.spec.ts
tests/e2e/AS-100-AS-079-guest-products.spec.ts
tests/helpers/guest-e2e.ts
playwright.config.ts
.github/workflows/ci.yml
scripts/check-e2e-projects.mjs
.gitignore
missions/20261212-224210/handoffs/F154-handoff.md

## Commands run
`npx playwright test AS-154 AS-100-AS-079 --project=desktop-chromium --project=pixel-7` (0) — 16 passed, 0 skipped (live baza, .env)
`npx playwright test --project=pixel-7 --project=desktop-chromium` (1) — 81 passed, 4 failed: AS-114 i AS-172 na oba projekta (poznata razlika sata ove mašine, FU-9; u CI zeleni)
`node scripts/check-e2e-projects.mjs` (1 lokalno zbog ta 4 pada; skripta radi: pixel-7 24 guest prošla)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 134 fajlova, 907 testova, grane 90,68%
Supabase MCP execute_sql: provjera da nema zaostalih test-e2e-f154 lokala/korisnika (0, 0, 0)
CI rezultat: vidi dolje u izvještaju orkestratoru (upisan nakon pusha)

## Decisions made
- Priprema podataka ide service ključem (fixture), ali svaka promjena koju test provjerava ide kroz pravi UI (superadmin Isključi/Uključi, vlasnik stolovi/proizvodi/kategorije).
- Gost koristi poseban browser kontekst u testovima vlasnika, da vlasnikova sesija ne miješa gostovu stranicu.
- pixel-7 u playwright.config.ts dobio testMatch /(guest|AS-172).*\.spec\.ts$/ — samo specifikacije gosta; CI pokreće desktop-chromium, pixel-7, safari, iphone.
- Dokaz u CI: JSON reporter + scripts/check-e2e-projects.mjs pada ako na desktop-chromium ili pixel-7 nema prošlih testova gosta, ima preskočenih/palih, ili pixel-7 ima manje od 20 prošlih.
- playwright.config.ts sada učitava .env (loadEnvConfig); bez toga su AS-114 i AS-172 pokrenuti sami tiho preskakani (test.skip jer env nije učitan).
- Slika kategorije: seed preko /galerija/*.webp putanja (lokalne slike), provjera naturalWidth > 0.
- Prvi pad AS-099 lokalno bio je ECONNRESET prema bazi (mrežni treptaj) i jedan neprovjeren bulk insert; dodata provjera greške na insertu.

## Out-of-scope work needed
- FU-9 (satne razlike): AS-114/AS-115/AS-172/AS-173 e2e padaju lokalno jer je sat mašine ispred baze; backdate treba izvesti iz created_at reda. Sada ovi specovi pri izolovanom pokretanju više se ne preskaču nego padaju lokalno (u CI prolaze).
- Greška učitavanja menija (guest-load-error) nije pokrivena e2e testom na engleskom kolačiću (teško izazvati); pokrivena unit testom.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: pixel-7 testMatch po nazivu fajla ("guest" ili AS-172) umjesto zasebnog spiska; novi fajlovi gosta se automatski uključuju ako u nazivu imaju "guest".

## Notes for the next worker
Supabase MCP korišćen samo za provjeru čišćenja. supabase/.temp/ namjerno nije commitovan. Trajanje e2e joba prije izmjene (run 50551095741, e33c9ee): e2e job 4,3 min, korak Playwright 2,65 min.
