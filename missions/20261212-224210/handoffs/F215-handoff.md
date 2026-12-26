# Handoff: F215 — Adresa menija sa nazivom lokala

## Status
COMPLETE

## Assertions covered
AS-205: PASS — novi QR, PNG i PDF vode na /<naziv-lokala>/<kod>; štampani /m/<kod> otvara isti sto bez preusmjerenja; potvrđeno unit, e2e (lokalni produkcijski build i produkcija).
AS-085: PASS — vlasnikova strana prikazuje adresu sa nazivom i jedinstvenim kodom; QR na ekranu se dekodira u nju.
AS-086: PASS — promjena imena lokala mijenja samo dio sa nazivom; stara adresa i dalje otvara isti sto (kod je jedini bitan). Trigger za token nije diran.
AS-087: PASS — obje adrese prikazuju meni i naziv stola; korpa, porudžbine i pauza za poziv su zajedničke; porudžbina i poziv rade sa nove adrese.
AS-089: PASS — preuzeti PNG (test i pravi browser) dekodira se u novu adresu i ta adresa otvara sto; PDF kartica se takođe dekodira u nju.
AS-092: PASS — deaktiviran sto daje „QR kod nije aktivan“ na obje adrese.
AS-093: PASS — ponovo aktiviran isti kod radi na obje adrese.
AS-094: PASS — nepostojeći kod (tačnog oblika) daje „QR kod nije pronađen“ sa statusom 200 na obje adrese; nepoznate strane i kod pogrešnog oblika daju 404.
AS-167: PASS — kod sa nove adrese se čisti iz URL-a, imena transakcije, breadcrumbs, spanova i referrera; privacy test sa produkcijskim buildom, pravim browserom i lažnim Sentry-jem pada na starom sentry-scrub.ts (curi iz browsera), prolazi na novom.

## Files changed
src/lib/guest/address.ts (novo)
src/lib/qr/token-format.ts (novo)
src/lib/qr/token.ts
src/proxy.ts
src/lib/supabase/session.ts
src/i18n/config.ts
src/i18n/request.ts
src/lib/sentry-scrub.ts
src/components/panel/table-qr.tsx
src/components/panel/tables-manager.tsx
src/components/panel/tables-section.tsx
src/components/panel/qr-pdf-export.tsx
src/components/panel/qr-pdf-section.tsx
tests/unit/AS-205-F215-address.test.ts (novo)
tests/unit/AS-205-F215-qr-output.test.tsx (novo)
tests/unit/AS-167-F215-scrub.test.ts (novo)
tests/e2e/AS-205-guest-venue-address.spec.ts (novo)
tests/e2e/AS-085.spec.ts
tests/privacy/AS-167-sentry-leak.test.ts
tests/unit/AS-082-tables-ui.test.tsx
tests/unit/AS-090-qr-pdf-section.test.tsx
tests/unit/AS-096-screen-qr-decode.test.tsx
missions/20261212-224210/handoffs/evidence/F215-stolovi-{375,768,1280}.png
missions/20261212-224210/handoffs/F215-handoff.md

## Commands run
`npm test` podijeljeno: offline fajlovi (`node node_modules/vitest/vitest.mjs run --fileParallelism --maxWorkers=3`, 60 živih izuzeto sa `--exclude`) (0), živi fajlovi serijski u tri dijela, pa `--merge-reports --coverage` (1) — 296 fajlova prošlo, 1 preskočen, 1 pao (`AS-068-storage-venue-live`: prolazna greška otpremanja `write-not-retried`); 2237 testova prošlo, 8 preskočeno; pokrivenost 95,86 / 93,15 / 94,81 / 96,83 %
`npx vitest run tests/unit/AS-068-storage-venue-live.test.ts` (0) — 6/6
`npm run test:privacy` (0) — 4/4; isto sa starim `sentry-scrub.ts` (1) — 2 pada
`npm run lint` (0; 2 upozorenja iz starog `.vitest/cov-live`), `npm run typecheck` (0), `npm run build` (0)
`npx playwright test AS-205 AS-085 AS-087 AS-098 AS-102 AS-111-guest-hung AS-172 AS-048-AS-066 --workers=1 --project=desktop-chromium --project=pixel-7` na lokalnom `next start` (0) — 43/43; stare snimke F093 vraćene
`PLAYWRIGHT_BASE_URL=https://qr-order-easy.vercel.app npx playwright test AS-205 --project=desktop-chromium` — prvi put (1): test je prešao na drugu adresu prije odgovora na poziv konobara (greška testa); poslije popravke (0)
`git push origin main` (0) — 4638a65 (kod), 35d3f23 (popravka e2e testa)
GitHub javni REST API (bez tokena): 4638a65 CI (verify + e2e) success, Perf (LCP) success, Deploy smoke success; 35d3f23 (samo e2e test) CI success, Deploy smoke success; `/api/version` = 35d3f23
MCP `execute_sql` (samo čitanje): 6 stolova, svi kodovi u formatu 22 znaka; na kraju 1 lokal, 3 naloga, 3 profila, 0 fajlova, 0 poruka, 2 porudžbine i 6 zahtjeva demo lokala (kao prije)
Brisanje jednog mog ostatka preko Storage API-ja po tačnoj putanji (`<obrisan test lokal>/categories/seed.png`, iz palog storage testa)

## Decisions made
- Proxy interno prepisuje /<naziv>/<kod> na /m/<kod> (nema nove rute u src/app): nepoznate putanje se ne hvataju, pa i dalje daju 404. /m/ se ne preusmjerava.
- Prepoznaje se samo tačan oblik koda (22 znaka base62) i tačno dva segmenta; prvi segment ne smije biti ruta aplikacije ili public folder, niti počinjati sa „.“ ili „_“.
- Stari 64-hex kodovi (F136; na produkciji ih nema) dobijaju u QR-u i dalje /m/<kod> (`menuUrl`), jer ih proxy ne prepoznaje.
- `tableUrl` ostaje kao stara adresa /m/; nova je `menuUrl`. `TABLE_TOKEN_RE` premješten u `token-format.ts` (i dalje se izvozi iz `token.ts`).
- Naziv: č,ć,š,ž bez kvačica, đ→dj, ostalo crtica, najviše 40 znakova; prazno → „lokal“; naziv jednak ruti → „<naziv>-lokal“.
- Korpa, token uređaja i pauze su u localStorage (po originu i stolu), nema kolačića sa putanjom, pa su zajednički bez izmjena.
- Bez migracija. LCP skripte i dalje mjere /m/ i nisu mijenjane; prepisivanje ne dodaje mrežni korak.
- Izmijenjeni postojeći testovi (adresa namjerno promijenjena): AS-085 e2e (putanja sa nazivom), AS-096 (ekranski QR), AS-082-ui (mock i očekivanje: čita se i ime svog lokala; dodat test), AS-090-qr-pdf-section (provjera da se prosljeđuje ime; komponenta izvoza zamijenjena lažnom), privacy AS-167 (dodate obje adrese menija). Pokrivenost stare /m/ adrese ostaje u AS-085/088/089/096 i gostovim e2e testovima.

## Out-of-scope work needed
- Vlasnikova strana stolova: dugme „Preuzmi PNG“ i duga adresa su sitni (izgled nije mijenjan; panel redizajn F219/F220).
- `scripts/check-prerender-warnings.mjs` i LCP mjerenje koriste samo /m/; po želji dodati i novu adresu.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: nepostojeći ali ispravno oblikovan kod iza bilo kog naziva daje isti odgovor kao /m/ (status 200, „QR kod nije pronađen“); pogrešan oblik koda daje 404.
AUTONOMOUS_DECISION: ako upit imena lokala u panelu ne uspije, QR se svejedno prikazuje sa „lokal“ u adresi (radi isto).
AUTONOMOUS_DECISION: čišćenje za Sentry zamjenjuje svaki segment od tačno 22 znaka base62 iza nekog drugog segmenta putanje, osim kad slijedi nastavak fajla.

## Notes for the next worker
- F216+: `page.url()` gosta može biti /<naziv>/<kod>; ne pretpostavljati /m/ na klijentu. Server Actions i `revalidatePath("/m/[token]")` rade kroz prepisivanje.
- Nova ruta u src/app ili folder u public mora u `RESERVED_SEGMENTS` (test AS-205 to hvata).
- U e2e: poziv konobara čekati po tekstu „Konobar je pozvan“, ne po `disabled` (dugme je onemogućeno i dok se šalje).
- `.vitest/reports` ima stare blob fajlove ranijih radnika; za `--merge-reports` koristiti sopstveni folder.
- Commit trailer je „Claude Sonnet 5.6“.
