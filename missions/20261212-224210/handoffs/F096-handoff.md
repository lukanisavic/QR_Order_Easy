# Handoff: F096 — Dnevni broj porudžbine „#12“

## Status
COMPLETE

## Assertions covered
AS-177: PASS — živi test (8 testova): dva lokala istog dana svaki od 1; 10 paralelnih slanja = 1..10 bez duplikata i rupa; isti ključ vraća isti broj i ne troši novi; ponoć po Europe/Podgorica zimi, ljeti i na oba dana promjene vremena (23:59/00:01 lokalno); zaposleni i vlasnik ne mogu promijeniti broj ni dan
AS-178: PASS — e2e na desktop-chromium i pixel-7: gost vidi „#N“ u potvrdi i u „Moje porudžbine“, osoblje isti „#N“ na kartici; živi test da get_device_orders vraća isti broj kao baza

## Files changed
tests/unit/AS-177-AS-178-daily-number-live.test.ts
tests/e2e/AS-177-AS-178-guest-daily-number.spec.ts
scripts/check-e2e-projects.mjs
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
missions/20261212-224210/handoffs/evidence/F096-daily-number-desktop-chromium.png
missions/20261212-224210/handoffs/evidence/F096-daily-number-pixel-7.png
missions/20261212-224210/handoffs/F096-handoff.md

## Commands run
`npx vitest run tests/unit/AS-177-AS-178-daily-number-live.test.ts` (0, 8 passed)
`npx playwright test tests/e2e/AS-177-AS-178-guest-daily-number.spec.ts --project=desktop-chromium --project=pixel-7` (0, 2 passed)
`npx tsc --noEmit` (0), `npx eslint .` (0)
`npm test` (0 u 3. pokretanju: 166 fajlova, 1252 testova, grane 91,24%); prva dva pokretanja pala na nepovezanim živim testovima (AS-030, AS-079 "user already registered"; AS-109, AS-113, AS-174 timeout hooka), svaki prolazi sam
Supabase MCP execute_sql (provjera ostataka u bazi)

## Decisions made
- Šema, okidač, RPC i prikaz već postoje i ispravni su; nije mijenjano ništa u src/ ni u bazi. Dopunjeni samo testovi.
- Midnight/DST testovi umeću red kroz admin klijent sa tačnim created_at (okidač računa order_day iz created_at), bez čekanja sata.
- E2E fajl mora imati „guest“ u nazivu da ga pixel-7 projekat uzme (GUEST_SPECS); dodat u REQUIRED_SPECS i njegov unit test.

## Out-of-scope work needed
(nema)

## Blockers

## Autonomous decisions

## Notes for the next worker
- Ručni scenario: 1) gost pošalje dvije porudžbine; 2) u potvrdi piše „#1“, zatim „#2“; 3) u „Moje porudžbine“ i na kartici osoblja isti brojevi.
