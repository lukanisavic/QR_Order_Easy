# Handoff: F227 — Testovi koji primijete gubitak ponašanja (M9 scrutiny 3. prolaz, FU-2)

## Status
COMPLETE

## Assertions covered
AS-067: PASS — pravi JPG (kodira ga preglednik) kroz formu kategorije u e2e; offline test forme. Oba padaju kad se JPG izbaci iz dozvoljenih tipova.
AS-150: PASS — e2e: starija prodaja i period "prošli mjesec" mijenjaju listu; offline test strane. Oba padaju kad strana ne proslijedi izbor.
AS-153: PASS — e2e: mjesečni grafik pokazuje stup od prije 6 mjeseci koji sedmični nema; offline test strane. Oba padaju kad strana ne proslijedi izbor.
AS-182: PASS — doslovno `QR182` kroz `deleteTable`; pada kad se konstanta u aplikaciji promijeni.
AS-185: PASS — e2e: WebP logo kroz formu, preuzet PDF sadrži logo na svakoj od 5 kartica; offline test od sekcije do PDF-a. Oba padaju na sve tri greške s logom.

## Files changed
tests/e2e/AS-067.spec.ts (novi test za JPG)
tests/e2e/AS-149-AS-150-AS-153-owner-stats.spec.ts (novi test za period i grafik)
tests/e2e/AS-185-qr-pdf-logo.spec.ts (novo)
tests/unit/AS-067-AS-150-AS-153-AS-182-AS-185-F227-wiring.test.tsx (novo, 5 testova)
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts (nova tri fajla u lažnom izvještaju + 1 test)
tests/helpers/pdf-inspect.ts (`pdfImages`)
scripts/check-e2e-projects.mjs (tri speca u REQUIRED_SPECS: AS-067 najmanje 2, statistika najmanje 2, AS-185 najmanje 1; desktop-chromium)
missions/20261212-224210/handoffs/F227-handoff.md

Kod aplikacije (`src/`) nije mijenjan.

## Commands run
`npm test` podijeljeno preko `node node_modules/vitest/vitest.mjs run`: offline 250 fajlova `--fileParallelism --maxWorkers=2` i živi serijski istovremeno
offline (1): 249 fajlova prošlo, 1 pao; 2080 testova prošlo, 1 pao (`test_AS_115_failed_request_shows_error_and_keeps_both_choices`, vidi Out-of-scope)
živi (0): 60 fajlova prošlo, 3 preskočena; 354 testa prošla, 15 preskočeno
`AS-164-demo-venue-live -t "demo lokal postoji"` (0): 1 prošao, 2 preskočena
`--merge-reports --coverage` (1, zbog istog AS-115 testa): 310 fajlova prošlo, 1 pao, 3 preskočena; 2435 testova prošlo, 1 pao, 17 preskočeno; pokrivenost 96,18 / 93,15 / 95,52 / 97,26 %
`node node_modules/typescript/bin/tsc --noEmit` (0)
`node node_modules/eslint/bin/eslint.js src tests scripts` (0)
`next build` + `next start` + `playwright test --project=desktop-chromium` u odbačenoj kopiji uz lažni Supabase na 127.0.0.1 (vidi Notes)
`git push origin main` (0): 8e95327
GitHub javni REST API na 8e95327: verify success (cijeli `npm test`), e2e success (172 prošla, provjera obaveznih fajlova prošla), Deploy smoke success, sentry-config success, sentry-delivery skipped (čeka secrets od korisnika); Perf se nije pokretao (nema izmjena u njegovim putanjama)
MCP `execute_sql` (samo čitanje), prije i poslije živih testova: isto (vidi Notes)

## Decisions made
- Stara prodaja se u e2e statistike upisuje pravo u `daily_product_stats` / `daily_venue_stats` servisnim ključem: porudžbine se brišu poslije 7 dana, pa starija prodaja postoji samo u dnevnim zbirovima. Periodi i grafik se biraju klikom na strani.
- PDF e2e provjerava sliku u samom PDF-u (broj po strani, dimenzije 40x24, boja srednjeg piksela), a ne samo da fajl postoji. Test prvo potvrdi da je u bazi `.webp`, da se pretvaranje u PNG stvarno izvrši.
- JPG e2e provjerava da je sačuvana slika 64x48, dakle baš otpremljena.
- Sva tri speca su u REQUIRED_SPECS, pa CI pada ako nestanu, budu preskočeni ili izgube test.
- Pao AS-115 test lokalno nisam ponavljao (pravilo: ne ponavljati provjeru da bi prošla). Fajl koji pada nije diran; isti test je prošao u CI-ju na 8e95327.

## Out-of-scope work needed
- `tests/unit/AS-079-AS-100-AS-120-F217-guest-screens.test.tsx`, `test_AS_115_failed_request_shows_error_and_keeps_both_choices`: nestabilan (već zapisano kao nalaz 8 u M9 scrutiny i dio FU-6). Čeka tekst greške pa odmah traži omogućene dugmad dok zahtjev još traje; treba `waitFor` za stanje dugmadi.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: offline testovi i uz svaki e2e, i novi test da obavezni specovi ne mogu nestati iz CI-ja.
AUTONOMOUS_DECISION: e2e dokazan lokalno uz lažni Supabase, bez guranja greške na main.

## Notes for the next worker

**Prekid:** rad je prekinut limitom korištenja poslije zelenog CI-ja, prije pisanja ovog fajla. Nastavljeno bez ponavljanja provjera; prije pisanja potvrđeno čisto stablo, 8e95327 na vrhu i da je odbačena kopija obrisana.

**Namjerne greške i ko ih je uhvatio** (svaka vraćena; `git status` poslije offline kruga nije pokazao izmjene u `src/`; e2e greške su bile samo u odbačenoj kopiji):

| Greška | Offline test | E2E test |
|---|---|---|
| `"image/jpeg"` izbačen iz `IMAGE_TYPES` | `test_AS_067_category_form_accepts_a_jpg_and_sends_it` pao | `test_AS_067_owner_uploads_a_real_jpg_through_the_category_form` pao (nema pregleda slike) |
| strana statistike ne šalje `period` i `chart` | `test_AS_150_chosen_period_...` i `test_AS_153_chosen_monthly_chart_...` pali | `test_AS_150_AS_153_chosen_period_and_monthly_chart_...` pao (lista ostala "Danas E2E") |
| `qr-pdf-section` šalje `logoUrl={null}` | `test_AS_185_stored_webp_logo_...` pao | `test_AS_185_downloaded_pdf_...` pao (0 slika na strani) |
| `qr-pdf-export` ne šalje `logo` u `buildQrPdf` | isti offline test pao | isti e2e pao (0 slika na strani) |
| `webpToPng` vraća null | isti offline test pao | isti e2e pao (pojavi se obavijest "bez logoa") |
| `ACTIVE_ORDERS_SQLSTATE = "QR183"` | `test_AS_182_delete_table_maps_the_database_sqlstate_QR182_...` pao | nema e2e (kod se vidi samo u trci; postojeći `AS-182.spec.ts` ide kroz provjeru prije brisanja) |

Uklanjanje tri fajla iz izvještaja ili manje testova od minimuma obara `check-e2e-projects` (`test_AS_067_AS_150_AS_153_AS_185_new_browser_proofs_...`).

**Kako je e2e pokretan lokalno** (nema Dockera): kopija repoa bez `.env` u scratchpadu, svi ključevi prazni ili lažni, mali lažni Supabase (auth, PostgREST, storage, stats RPC) na 127.0.0.1, produkcijski build. Novi testovi su tu prošli, a ispravni CI potom potvrdio na pravom lokalnom steku. Stariji `test_AS_149_AS_150_owner_sees_counts_and_best_sellers` na mocku pada jer mock nema `set_order_status`; u CI-ju prolazi. Kopija traži pravi `node_modules` (Turbopack ne prati junction), a `next dev --webpack` ne učitava Tailwind, pa su dijalozi neupotrebljivi. Junction je uklonjen bez diranja pravog `node_modules`, kopija obrisana, procesi zaustavljeni.

**Živa baza prije i poslije** (broj i md5 lokala, kategorija, proizvoda i stolova isti): 1 lokal, 3 profila, 3 naloga, 13 kategorija, 46 proizvoda, 6 stolova, 2 porudžbine, 3 stavke, 6 zahtjeva, 0 poruka, 0 fajlova.

`tests/e2e/AS-067.spec.ts` se u CI-ju izvršava i na desktop-safari i iphone, pa novi JPG test pokriva i JPEG rezervni put.
