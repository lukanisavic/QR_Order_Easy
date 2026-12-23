# Handoff: F089 — Brzina menija za gosta

## Status
COMPLETE

## Assertions covered
AS-119: PASS — LCP na simuliranom mobilnom 4G (Pixel 7, slow 4G 1,6 Mbit/s + 150 ms RTT, CPU 4x) nad produkcijskim buildom: prije 2396 ms (hladno) / 1284 / 684 / 700; poslije 1320-1368 ms (hladno) / 292-648 / 328-548; budžet < 3000 ms.

## Files changed
src/components/guest/category-grid.tsx
next.config.ts
package.json
playwright.perf.config.ts
tests/perf/guest-menu-lcp.spec.ts
tests/unit/AS-099-AS-101-category-grid.test.tsx
missions/20261212-224210/handoffs/F089-handoff.md

## Commands run
`npx next build` (0)
`npm run test:perf` (0) — 3 passed, prije i poslije izmjene
`npm run lint` (0)
`npm run typecheck` (0)
`npx playwright test --project=desktop-chromium --project=pixel-7` na AS-098, AS-100 focus, AS-048 reopen (22 passed), AS-155/156/157 i AS-067 (2 passed) (0)
`npm test` (0) — 239 fajlova, 1732 testova, pokrivenost 95,96% (4064/4235); nema flaky fajlova
Supabase MCP execute_sql (samo čitanje): provjera ostataka test podataka — 0 lokala, 0 kategorija

## Decisions made
- Mjerenje: Playwright + CDP ograničenje (Lighthouse "slow 4G" parametri) i LCP iz PerformanceObserver-a, umjesto nove zavisnosti (lighthouse 13.9.1 nije dodan). Nema nove biblioteke; ocjenjuje se najgori od 4 uzorka.
- Test je u zasebnoj konfiguraciji (playwright.perf.config.ts, `npm run test:perf`, nad `next start` na portu 3100) i NIJE u CI: zavisi od mašine, a spec kaže "za sada lokalno". Time CI ne može postati nestabilan.
- Slike kategorija prebačene sa običnog `<img>` na next/image (sizes, srcset, prve 2 kartice priority, ostale lijeno). Najveći dobitak: hladni LCP 2396 -> ~1350 ms, jer 12 slika (do 189 KB) više ne tjera mrežu odjednom.
- next.config.ts: remotePatterns samo za javni bucket venue-images ovog Supabase hosta; dangerouslyAllowLocalIP samo kad je host 127.0.0.1/localhost (CI lokalni Supabase).
- Motion/recharts nisu na ruti /m/* (već ranije), meni je server-renderovan; nije bilo potrebe za DB indeksima ni migracijom.
- Unit test AS-099 prilagođen: src je sada /_next/image?url=<izvor>, provjerava se izvorni url.
- Test lokal pravi Fixture iz tests/helpers/guest-e2e.ts sa uniqueSuffix() (ime test-e2e-f154 perf-f089 <sufiks>), 12 kategorija x 8 proizvoda, briše ga u finally. Demo lokal nije dirnut.

## Out-of-scope work needed
- Ako se želi CI provjera brzine: dodati job koji pokreće `npm run test:perf` (zahtijeva build + chromium); preporuka tek poslije par stabilnih lokalnih mjerenja.
- Logo lokala (header) je i dalje običan `<img>`; mali je (h-12), nije LCP.

## Blockers
(nema)

## Autonomous decisions
AUTONOMOUS_DECISION: Umjesto Lighthouse CLI korišten Playwright + CDP throttling, jer spec dopušta "Playwright ili lighthouse CLI" a ne dodaje zavisnost.

## Notes for the next worker
- Ručni scenario (3 koraka, izvršen lokalno): 1) `npx next build`; 2) `npm run test:perf` (sam pokreće `next start -p 3100`, pravi test lokal, mjeri, briše); 3) pročitati red "AS-119 LCP uzorci (ms)" u izlazu.
- Evidence: izlaz testova gore; screenshot nije potreban (nema promjene izgleda; slike su iste dimenzije).
- Nema pokrenutih procesa (server i browser koje je test pokrenuo su zaustavljeni).
