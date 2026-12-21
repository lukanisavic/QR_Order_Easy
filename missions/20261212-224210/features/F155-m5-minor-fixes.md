# F155: Sitne M5 popravke (M5 scr. FU-8)

**Milestone:** M9 — Završno: demo, testovi, brzina, objava
**Estimated worker time:** 45 minutes
**Depends on:** F139, F154
**Follow-up of:** F041, F047, F048 (milestones/M5-scrutiny.md, 1. prolaz)

## Assertion IDs covered
- AS-060: Gost ne može pročitati porudžbine drugih gostiju, ni direktnim pozivom baze.
- AS-070: Vlasnik može dodati proizvod sa nazivom, opcionim opisom, cijenom i kategorijom.
- AS-098: Meni gosta prikazuje logo i glavnu boju lokala.
- AS-111: Gost vidi status svake svoje porudžbine kako se mijenja, bez osvježavanja stranice.
- AS-113: Gost vidi samo porudžbine poslate sa svog uređaja, ne porudžbine drugih gostiju.
- AS-116: Sav tekst interfejsa menija za gosta (npr. „Korpa“, „Poruči“) je na srpskom.

## Problem
Manji nalazi iz M5 scrutiny izvještaja. Detalji i linije koda: milestones/M5-scrutiny.md.

## Rješenje (odluka orkestratora)
- Rezervni prikaz za pokvarenu sliku/logo; html lang i 404 na srpskom.
- Napomena gostu da je status možda zastario kad osvježavanje ne uspijeva.
- Porudžbine obrisanih stolova ostaju u get_device_orders; isti redosljed proizvoda za vlasnika i gosta.
- Stroži AS-060 testovi; popraviti nestabilan AS-070 toast test.

## Clarified implementation
Naslijeđeno od F041, F047, F048 (clarifications/<ID>-clarification.md) i clarifications/FUNKCIONALNE-ODLUKE.md. Gdje se razlikuju, važi ovaj fajl. Ako se mijenja baza: samo nova migracija sortirana poslije svih postojećih, primijenjena live (Supabase MCP ili rezervni put iz mcp-registry.md).

## Definition of done
- Test za svaku izmjenu.
- lint, typecheck, `npm test` zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.

## Dopuna orkestratora (2026-12-19, poslije F149)
- category-grid.tsx: poslije reload-a unutar otvorene kategorije prikazuju se kartice, ali u istoriji browsera ostaje stavka viška (prvo „nazad“ ne radi ništa). Vratiti kategoriju iz history.state ili očistiti stavku.

## Dopuna orkestratora (2026-12-20, M5 scrutiny 2. prolaz, FU-15)
- Stavku o istoriji browsera iz prethodne dopune preuzima F162; ovdje je ne raditi.
- Provjera „nema engleskog“ kod gosta: porediti sa svim tekstovima iz en.json koji se razlikuju od srpskih; srpska oznaka za oblast toast poruka.
- Razlog odbijanja mora imati bar jedan vidljiv znak (sada prolaze U+200E, U+00AD, U+2800, U+3164) — baza i forma (AS-130).

## Dopuna orkestratora (2026-12-20, M5 UX)
- Kategorija bez slike prikazuje praznu sivu traku: ukloniti traku ili staviti smislen prikaz.
- Na /m/[token] html lang mora biti sr i sa engleskim kolačićem.
- Ispitati Next.js poruku „encountered uncached data during prerendering“ na /m/[token] (dev server); ukloniti uzrok ako utiče na brzinu (AS-119).

## Dopuna orkestratora (2026-12-21, iz pregleda F094)
- Napomena na STAVCI još koristi HTML maxLength i brojač u UTF-16 jedinicama (emoji se broji kao 2, pa staje samo 100 emojija), a baza broji znakove. Uskladiti sa opštom napomenom (`normalizeNote`, brojanje po znaku) i prilagoditi postojeći AS-105 test koji provjerava atribut maxlength.

## Dopuna orkestratora (M6 scrutiny 2. prolaz, FU-A — major)
**FU-A (major, outside the M6 assertions): item notes trimmed the same way in the app and the DB.**
- The problem: `noteSchema` measures length after JS `.trim()`, which strips tabs, newlines and NBSP. The action sends item notes untrimmed (`src/app/m/[token]/actions.ts:28`). Postgres `btrim(x)` strips only spaces.
- The effect: an item note of 200 characters with a newline or tab at either end passes the client check. The DB then rejects it as `note_too_long`, and the guest sees a generic "unknown" error. Edge newlines are also stored.
- The unit test `test_AS_174_length_is_measured_after_trim_for_general_and_item_notes` asserts the client behaviour, which the DB contradicts.
- Fix: trim item notes in the action (`i.note.trim()`, omitted if empty), and/or use `btrim(x, E' \t\r\n\u00a0')` in `submit_order`.
- Tests: a live test that submits an item note of `"\n" + 200×a` and expects success with a 200-character stored note.

Uskladi app i bazu (ista definicija trim-a, ista mjera dužine u code pointima) i ispravi F167 unit test koji tvrdi suprotno bazi; dodaj live test sa napomenom stavke od 200 znakova + novi red na kraju.
