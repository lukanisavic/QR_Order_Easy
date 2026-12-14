# M4 Scrutiny — Meni, stolovi i QR (vlasnik) — pass 2

Mission: 20261212-224210. Date: 2026-12-14. Reviewer: scrutiny-validator (read-only).
Scope: all M4 assertions, with a fresh per-feature review of the pass-1 follow-ups F134 (cd16c2f), F135 (65525e0), F136 (9f29e52), F137 (10c32ee) and F138 (6aaf863). Four parallel reviewers ran: F134+F138 were reviewed together because F138 replaces F134. The key findings were re-checked directly in code. Assertions whose code did not change since pass 1 (commit 2a7fd14) keep their pass-1 verdicts, which are re-stated below. F139 (the M4 minor bundle) is scheduled in M5 and is not part of this pass.

**Overall verdict: FAIL.** There is 1 blocker (AS-067: every image upload fails in browsers that cannot encode WebP from a canvas, i.e. Safari/iOS). There is also 1 FAIL caused by a test gap that pass 1 already asked to close (AS-091). AS-066 has a major atomicity defect. The pass-1 blockers for AS-090 (transposed QR) and the 1 MB body limit are fixed.

Lint: clean. Typecheck: clean. Unit tests: 104 files / 677 tests pass, with 0 skipped; the live-DB AS-086 test ran. Coverage: 93.95% statements, 90.42% branches. E2E (Playwright) was not run by the validator, and the gh CLI is not available to check CI runs.

## Assertion results

| ID | Result | Reason |
|---|---|---|
| AS-038 | PASS | Unchanged since pass 1: server guards hold. Test-quality majors are carried to F139 |
| AS-054 | PASS | Admin reorder now uses the same RPC; the superadmin RLS branch permits it. Admin delete gets a fresh, server-bound product count |
| AS-063 | PASS | Unchanged |
| AS-064 | PASS | Unchanged |
| AS-065 | PASS | Unchanged. The image-cleanup tests are now correctly labelled AS-065 |
| AS-066 | FAIL | **major**: one-statement RPC, but it never RAISEs. The row-count check is in TS after the UPDATE has committed (`src/lib/menu/categories.ts:122-125`), so a mismatch returns `notFound` while the partial reorder persists. Direct RPC calls with partial or duplicate lists create duplicate positions. No real-DB test exists; unit tests mock `count = ids.length`. Guest half is still INCONCLUSIVE (F042) |
| AS-067 | FAIL | **blocker**: `src/lib/menu/image-compress.ts:34-35` always re-encodes to WebP and returns `generic` when `canvas.toBlob` returns a non-WebP blob. Safari/WebKit (iPhone, iPad, Mac Safari) does not encode WebP from a canvas, so all uploads there fail. The unit test `AS-067-category-image-client.test.ts:101-105` makes this the expected behaviour, and `playwright.config.ts` runs Chromium only. On Chromium the flow is genuine: the e2e uploads a 4.9 MB noise PNG and proves the image bytes skip the Next server |
| AS-068 | PASS | Gallery path unchanged and its tests pass. `pathFromUrl` still removes the old uploaded file |
| AS-069 | PASS | Client rejects over 5 MB and wrong types with a Serbian message. Server re-downloads, sniffs magic bytes, checks size and extension and deletes bad objects (`category-image.ts:63-70`). Bucket limits remain as backstop. Minor: the e2e over-5 MB case only exercises the client check |
| AS-070 | PASS | Unchanged |
| AS-071 | PASS | Unchanged |
| AS-072 | INCONCLUSIVE | Guest half not built; re-tracked to F043 |
| AS-073 | PASS | Unchanged |
| AS-074 | INCONCLUSIVE | Guest half not built; re-tracked to F043 |
| AS-075 | INCONCLUSIVE | Guest half not built; re-tracked to F043 |
| AS-076 | PASS | Unchanged (panel and admin surfaces) |
| AS-082 | PASS | Unchanged |
| AS-083 | PASS | Unchanged |
| AS-084 | PASS | Unchanged |
| AS-085 | PASS | DB default is now 22-char base62 (`private.new_table_token()`) and a unique constraint holds. Minor: a direct PostgREST insert can choose a weak token, since only `char_length>=22` is enforced |
| AS-086 | PASS | A BEFORE UPDATE trigger rejects any token change when `auth.uid()` is set, which covers owner, staff and superadmin. A live real-DB test ran in this pass, and in CI it cannot be skipped silently because `CI_REAL_DB=1` makes setup throw |
| AS-088 | PASS | Unchanged. Slug minor carried to F139 |
| AS-089 | PASS | Unchanged |
| AS-090 | PASS | Fixed: `qrMatrix` reads `get(y,x)` (`src/lib/qr/pdf.ts:55`). `AS-090-qr-pdf-content.test.tsx` rebuilds the module grid from the drawn squares in the PDF and compares each module with an asymmetry check, so a transposed or mirrored code fails. Name, text and diacritics are verified from the PDF text. Inactive tables are filtered twice |
| AS-091 | FAIL | **major**: `buildQrPdf` correctly renders custom text, but no test proves that text typed in the UI reaches it. The UI download test (`AS-090-qr-pdf.test.tsx:88-97`) never edits the text or inspects the blob. Replacing `p.data` with `DEFAULT_CARD_TEXT` at `qr-pdf-export.tsx:48` passes every test. Pass 1 asked for this component test explicitly |
| AS-092 | INCONCLUSIVE | Guest half not built; re-tracked to F040/F046 |
| AS-093 | INCONCLUSIVE | Guest half not built; re-tracked to F040 |
| AS-095 | PASS | Unchanged |
| AS-096 | PASS | Local `qrcode` only; no external QR host is found in a grep. A new test rasterises the rendered on-screen SVG, decodes it with jsQR and compares it to a literal absolute URL. `tableUrl` throws on a missing or relative site URL, and `next.config.ts` fails the build without it |
| AS-170 | PASS | Unchanged |
| AS-181 | PASS | The count is re-fetched when the dialog opens, with confirm disabled while it loads (`categories-manager.tsx:166-176,361`). The cascade is covered by the FK and the `AS-063.spec.ts` e2e. Minor: if the fetch fails, the dialog silently falls back to the page-load count, and a late response can overwrite another row's count |
| AS-182 | PASS | Unchanged. P0001 mapping minor carried to F139 |
| AS-183 | PASS | Unchanged |

## Failures and issues by severity

### Blocker
- **B1 (AS-067), Safari/iOS uploads always fail.** `src/lib/menu/image-compress.ts:35`:
  ```ts
  if (!blob || blob.type !== "image/webp") return { ok: false, error: "generic" };
  ```
  WebKit's `canvas.toBlob(cb, "image/webp", q)` falls back to PNG, so every JPG, PNG or WebP upload from Safari shows a generic error. Note: the WebKit behaviour comes from the reviewer's knowledge and was not web-verified in this pass; a WebKit Playwright run settles it either way. Nothing in CI would catch it, because e2e runs only Chromium and Pixel 7 (Chrome) and the unit test locks in the failure.

### Major
- **AS-066, non-atomic validation.**
  - `reorder_categories` (`supabase/migrations/20261214100000_reorder_categories_rpc.sql`) does not compare `row_count` with `cardinality(p_ids)`, does not reject duplicates and does not RAISE.
  - The TS check runs after the commit, so a reported failure can leave a partial reorder behind.
  - No `unique(venue_id, position)` constraint exists.
  - No automated real-DB test covers the RPC. `tests/e2e/AS-066.spec.ts` exists, but there is no evidence it ran after the change.
- **AS-091, missing UI-to-PDF test** (see table).
- **AS-067 tests mostly mirror the implementation.** The client and action unit tests use mocked deps and exact path strings. The e2e is the only behavioural proof, it is Chromium-only, and it does not fetch the 4.9 MB result URL.

### Minor
- **Orphaned Storage objects.** If `confirm` throws or the network drops after a direct upload, nothing cleans up (`category-image-client.ts:23-28`). The regex-`forbidden` path also leaves the object.
- **Originals over 5 MB are rejected before compression**, even though compression would shrink them. This matches the assertion but is poor UX for phone photos.
- **Empty `file.type`** (seen on some OS/browser combinations) gives `imageBadType`, with no extension fallback.
- **AS-181 fallbacks.** Stale-count fallback with no warning, and a cross-row response race (`categories-manager.tsx:173,354-355`).
- **Weak tokens via direct insert.** An owner inserting through PostgREST can choose a weak token; only the length is checked.
- **Site URL handling:**
  - `NEXT_PUBLIC_SITE_URL` must be set for each Vercel environment, or the build fails. A shared value would point preview QR codes at production.
  - The regex accepts `http://` and odd hosts.
  - `TableQr` calls `tableUrl` during render, so a bad value crashes the component instead of showing `qrFailed`.
- **PDF section errors.** If the tables query fails, the section returns `null` with no message (`qr-pdf-section.tsx:14`). `revokeObjectURL` is called immediately after click.
- **Fragile AS-096 test.** The rasteriser only parses `M/m/h` path commands, so it is coupled to the current `qrcode` SVG output.

## Recommended follow-up features

1. **Cross-browser category image upload (AS-067, blocker).** In `compressImage`, if `canvas.toBlob(..., "image/webp")` returns a non-WebP blob, fall back to `image/jpeg` (quality ladder 0.85/0.7/0.55). Alternatively, when the original is already ≤5 MB and has an allowed sniffed type, upload it unchanged. Name the Storage path with the real extension (`.jpg`, `.png` or `.webp`); the server regex and sniff already accept these. Replace the unit test that expects `generic` for a PNG blob with one that expects a successful JPEG fallback, and assert the uploaded path extension matches the blob type. Add a `webkit` Playwright project (Desktop Safari and iPhone) and run `tests/e2e/AS-067.spec.ts` on it, uploading both a ~4.9 MB JPEG and a PNG. Also fetch the resulting large image URL and assert 200 with an image content-type. Clean up the uploaded object on the client when `confirm` fails or throws.

2. **Self-validating reorder RPC (AS-066, major).** Change `reorder_categories` so that, inside the function, it:
   - rejects `p_ids` with duplicates;
   - rejects `p_ids` that do not exactly equal the venue's current category ids (checked under `FOR UPDATE` row locks);
   - RAISEs (rolling back) when `row_count <> cardinality(p_ids)`.

   Map the raised error to the existing `notFound`/`generic` keys in TS. Add a real-DB vitest test, gated like `AS-086-table-token-immutable-live.test.ts` so it cannot be skipped in CI, that calls the RPC as an owner JWT with:
   - a partial list;
   - a duplicate list;
   - another venue's ids.

   Each call must leave all positions unchanged. A valid call must persist exactly the new order. Consider `unique(venue_id, position) deferrable initially deferred`.

3. **Prove the edited card text reaches the PDF (AS-091, major).** In the `QrPdfExport` component test:
   - type a custom text (e.g. "Dobrodošli");
   - click download;
   - capture the Blob passed to `URL.createObjectURL`;
   - run the existing text-extraction helper from `AS-090-qr-pdf-content.test.tsx` on its bytes;
   - assert the custom text is present and "Skeniraj i poruči" is absent.

   A regression that passes `DEFAULT_CARD_TEXT` to `buildQrPdf` must fail this test.

4. **M4 pass-2 minor bundle (fold into F139 or a sibling).**
   - Warn the user, or keep confirm disabled, when the fresh product-count fetch fails, and ignore responses for a row that is no longer selected.
   - Show an inline error when the PDF tables query fails, and delay `revokeObjectURL`.
   - Wrap `tableUrl` in `TableQr` so a bad value shows `qrFailed`.
   - Require `https://` for `NEXT_PUBLIC_SITE_URL` in production builds and document per-environment Vercel values.
   - Add a `CHECK` on `tables.token` (`^[0-9A-Za-z]{22}$` for new rows, or a trigger forcing the DB default on insert for non-service-role callers).

## Full lint / typecheck / test output

```
### npm run lint

> qr-order-easy@0.1.0 lint
> eslint .

exit 0
### npm run typecheck

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

exit 0
### npm test

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  104 passed (104)
      Tests  677 passed (677)
   Start at  08:51:23
   Duration  284.16s (tests 55%, environment 28%, setup 8%, import 8%, worker 1%)

Environment  jsdom was created 104 times · 74.15s total, 28% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   93.95 |    90.42 |   92.75 |   94.89 |                   
 ...th)/na-cekanju |   92.85 |      100 |   66.66 |    90.9 |                   
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 ...(auth)/prijava |   95.34 |       90 |      80 |   97.14 |                   
  actions.ts       |   96.55 |    85.71 |   83.33 |     100 | 25                
  content.tsx      |     100 |     87.5 |     100 |     100 | 11                
  page.tsx         |   66.66 |      100 |      50 |   66.66 | 12                
 src/app/admin     |   88.88 |      100 |      75 |   88.88 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...in/lokali/[id] |   94.11 |      100 |     100 |   94.11 |                   
  actions.ts       |   94.11 |      100 |     100 |   94.11 | 66-67             
 ...i/[id]/lozinka |   78.26 |    66.66 |   78.57 |   81.96 |                   
  actions.ts       |   94.73 |    66.66 |     100 |     100 | 20,34             
  loading.tsx      |       0 |      100 |       0 |       0 | 4                 
  page.tsx         |       0 |        0 |       0 |       0 | 8-29              
  ...word-form.tsx |     100 |    94.73 |     100 |     100 | 49                
 ...kali/[id]/meni |    57.6 |    33.33 |   66.66 |   58.66 |                   
  actions.ts       |   59.55 |    33.33 |   70.27 |   61.11 | ...28-129,143-146 
  page.tsx         |       0 |      100 |       0 |       0 | 7-20              
 ...in/lokali/novi |   86.66 |    81.81 |   77.77 |   89.28 |                   
  actions.ts       |     100 |       60 |     100 |     100 | 14-17             
  ...enue-form.tsx |   91.66 |     91.3 |     100 |     100 | 28,58             
  page.tsx         |       0 |      100 |       0 |       0 | 7-16              
 src/app/iskljucen |   66.66 |      100 |   33.33 |    62.5 |                   
  page.tsx         |       0 |      100 |       0 |       0 | 6-12              
 src/app/nalog     |   94.73 |      100 |    90.9 |   94.28 |                   
  page.tsx         |   71.42 |      100 |      50 |   66.66 | 8-9               
 src/app/osoblje   |   83.33 |      100 |   66.66 |   83.33 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 src/app/panel     |   83.33 |      100 |   66.66 |   83.33 |                   
  layout.tsx       |       0 |      100 |       0 |       0 | 5                 
 ...nel/kategorije |    89.1 |     75.8 |   93.93 |   88.76 |                   
  actions.ts       |   83.87 |       65 |   90.47 |   82.69 | 32-40,95-99       
  image-action.ts  |   97.36 |    95.45 |     100 |   97.22 | 77                
 ...anel/proizvodi |     100 |    92.85 |     100 |     100 |                   
  actions.ts       |     100 |    92.85 |     100 |     100 | 21                
 .../panel/stolovi |     100 |    93.75 |     100 |     100 |                   
  actions.ts       |     100 |    93.75 |     100 |     100 | 30                
 src/components    |   92.85 |       75 |     100 |    92.3 |                   
  ...-switcher.tsx |   92.85 |       75 |     100 |    92.3 | 31                
 ...mponents/admin |   98.96 |     84.7 |     100 |    98.9 |                   
  ...-expiring.tsx |     100 |    83.33 |     100 |     100 | 29                
  venue-card.tsx   |     100 |    92.85 |     100 |     100 | 42                
  ...u-section.tsx |   95.23 |       70 |     100 |   93.75 | 30                
  ...s-section.tsx |     100 |       80 |     100 |     100 | 37,49-66,94       
 ...mponents/panel |   94.23 |    88.64 |   95.08 |    96.4 |                   
  ...s-manager.tsx |   91.15 |    84.15 |   94.28 |   94.85 | ...59,186,248,281 
  ...s-section.tsx |     100 |       90 |     100 |     100 | 29                
  ...s-manager.tsx |   95.32 |    91.39 |   93.33 |   97.89 | 243,330           
  ...df-export.tsx |   86.84 |    66.66 |     100 |   88.57 | 14-18             
  ...f-section.tsx |     100 |     87.5 |     100 |     100 | 15                
  sidebar.tsx      |      90 |      100 |      80 |   88.88 | 45                
  ...s-manager.tsx |   96.42 |    89.47 |   96.15 |   98.61 | 170               
 src/config        |     100 |       75 |     100 |     100 |                   
  site.ts          |     100 |       75 |     100 |     100 | 29-31             
 src/lib/admin     |     100 |    98.14 |     100 |     100 |                   
  ...r-password.ts |     100 |    95.45 |     100 |     100 | 39                
  ...l-expiring.ts |     100 |    95.23 |     100 |     100 | 39                
 src/lib/auth      |   98.78 |    95.31 |     100 |    99.5 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.82 |    90.24 |     100 |   97.56 | 52                
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/format    |     100 |    94.44 |     100 |     100 |                   
  price.ts         |     100 |    94.44 |     100 |     100 | 6                 
 src/lib/menu      |   98.98 |    98.34 |     100 |     100 |                   
  ...gory-image.ts |   98.07 |    98.41 |     100 |     100 | 15                
  gallery.ts       |   92.85 |    85.71 |     100 |     100 | 32                
  products.ts      |   98.86 |    96.66 |     100 |     100 | 61,96             
 src/lib/panel     |     100 |    83.33 |     100 |     100 |                   
  nav.ts           |     100 |    83.33 |     100 |     100 | 24                
 src/lib/qr        |    90.9 |    82.92 |     100 |   94.25 |                   
  pdf.ts           |   88.75 |    79.31 |     100 |   92.85 | 97-101            
  token.ts         |     100 |       90 |     100 |     100 | 19                
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 569               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 93.95% ( 2005/2134 )
Branches     : 90.42% ( 1312/1451 )
Functions    : 92.75% ( 474/511 )
Lines        : 94.89% ( 1728/1821 )
================================================================================
exit 0
```
