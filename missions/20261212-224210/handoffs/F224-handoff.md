# Handoff: F224 — Bez poznatih lozinki u skriptama i kodova stolova u Sentry-ju

## Status
COMPLETE

## Assertions covered
AS-062: PASS — skripta za prerender: nasumična lozinka, odbija bazu koja nije lokalna, briše i na prekid, neuspjelo brisanje je greška; skeniranje lozinki obuhvata scripts/, tests/perf, tests/smoke, tests/helpers
AS-161: PASS — postojeći testovi promjene lozinke prolaze; F222 skeniranje (naziv nosi AS-161) nije oslabljeno
AS-167: PASS — `filename`/`abs_path` u stack okvirima se čiste; putanje skripti ostaju znak po znak iste

## Files changed
scripts/check-prerender-warnings.mjs
scripts/prerender-data.mjs (novo)
scripts/prerender-data.d.mts (novo)
src/lib/sentry-scrub.ts
tests/unit/AS-062-F224-prerender-script.test.ts (novo)
tests/unit/AS-167-F224-frame-paths.test.ts (novo)
tests/unit/AS-062-AS-161-F222-test-accounts.test.ts

## Commands run
`npm test` podijeljeno (`node node_modules/vitest/vitest.mjs run`): offline `--fileParallelism --maxWorkers=3` 249 fajlova / 2045 testova (0); živi serijski 57 fajlova prošlo, 1 preskočen, 328 testova, 2 preskočena (0); `AS-164-demo-venue-live -t "demo lokal postoji"` 1 prošao, 2 preskočena (0); `--merge-reports --coverage` (0): 307 fajlova prošlo, 1 preskočen; 2374 testa prošla, 4 preskočena; pokrivenost 96,01 / 93,08 / 95,17 / 97,03 %
`npx tsc --noEmit` (0), `npx eslint src tests scripts` (0)
Omotač paralelnog pokretanja je sam izašao s kodom 1 zbog završnog `tail -5` na dva fajla; sva četiri dijela su ispisala izlaz 0
Novi testovi nad starim `sentry-scrub.ts` i `check-prerender-warnings.mjs` (očekivano 1): 15 od 36 pada
`git push origin main` (0): e120f9b
GitHub javni REST API: CI (verify, uključujući korak `check-prerender-warnings.mjs` na lokalnom steku, i e2e) i Deploy smoke na e120f9b success
MCP `execute_sql` (samo čitanje): brojevi i md5 prije i poslije identični (1 lokal, 3 profila, 3 naloga, 13 kategorija, 46 proizvoda, 6 stolova, 2 porudžbine, 3 stavke, 6 zahtjeva, 0 poruka, 0 fajlova)

## Decisions made
- Skripta odbija cijelo pokretanje (prije builda i dev servera) ako `NEXT_PUBLIC_SUPABASE_URL` nije 127.0.0.1, localhost ili [::1]; prazan URL se takođe odbija. Dozvola je `CHECK_ALLOW_REMOTE_DB=1` i čita se prije `.env` fajlova, pa zapis u `.env` ne otvara bazu.
- Playwright po defaultu sam gasi proces na Ctrl+C i time preskače brisanje, pa se preglednik pokreće s `handleSIGINT/SIGTERM/SIGHUP: false`.
- Brisanje čeka nalog koji se upravo pravi; poslije početka brisanja novi se ne prave. Ponovljeni Ctrl+C ne prekida brisanje. Dodati su i SIGHUP i SIGBREAK.
- Logika je u `scripts/prerender-data.mjs` da se testira s lažnom bazom. Testovi same skripte koriste lažne URL-ove, prazan folder (bez `.env`) i zauzet port, pa ni pokvarena zaštita ne dolazi do baze. Skripta nije pokretana nad živom bazom.
- U okviru steka, putanja koja (bez upita) završava na .js/.mjs/.cjs/.ts/.tsx/.jsx ostaje potpuno ista (uklj. `?dpl=`), da se poklapa s `debug_meta` i source mapama. Sve ostalo ide kroz `scrubString`.
- Strože skeniranje (svako polje ili konstanta lozinke, ne samo u poznatim pozivima) važi samo za nove foldere.

## Out-of-scope work needed
- `debug_meta.images[].code_file` se i dalje ne čisti (namjerno, zbog source mapa). SDK tu upisuje samo fajlove s ubačenim debug ID-om (chunk-ove), pa adresa stranice tu ne bi trebalo da se nađe; nije provjereno u pravom pregledaču.
- Ostala ručna polja okvira (`module`) nisu čišćena; spec traži `filename` i `abs_path`.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: ime varijable za izričitu dozvolu je `CHECK_ALLOW_REMOTE_DB=1` (u skladu s postojećim `CHECK_PORT` i `CHECK_SKIP_BUILD`).

## Notes for the next worker
- Prekid pravim Ctrl+C nije izveden nad cijelom skriptom (traži dev server i lokalnu bazu, a na Windowsu se SIGINT ne može poslati procesu iz testa); pokriven je testovima `createStopper` s lažnom bazom i provjerom da je skripta povezana s njim.
- Ako bi Supabase poziv visio bez odgovora, brisanje na prekid ga čeka; tada se proces mora ugasiti ručno i test nalozi (`test-prerender-*`) obrisati.
