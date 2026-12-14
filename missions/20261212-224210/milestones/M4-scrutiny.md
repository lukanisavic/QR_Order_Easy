# M4 Scrutiny — Meni, stolovi i QR (vlasnik)

Mission: 20261212-224210. Date: 2026-12-13. Reviewer: scrutiny-validator (read-only).
Features: F027, F028, F029, F030, F031, F032, F033, F034, F035, F036, F037, F038, F039, F099, F100, F101.
There were 14 parallel per-feature reviewers: F099 was reviewed with F028, and F101 with F034, because they share code and tests. Key findings (B1, B2, AS-086 guard) were re-verified directly.

**Overall verdict: FAIL.** There are 2 blockers (AS-067, AS-090) and 1 FAIL caused by missing test coverage (AS-091). 7 assertions are INCONCLUSIVE because the guest half does not exist yet (M5) and must be re-tracked.

Lint: clean. Typecheck: clean. Unit tests: 99 files / 650 tests pass. Coverage: 94.25% statements, 91.12% branches. E2E was not run by the validator.

## Assertion results

| ID | Result | Reason |
|---|---|---|
| AS-038 | PASS | Server guards hold: `requireRole("panel")` in the layout, `PageGuard` on every page, and an owner check in every panel action. The AS-038-named unit tests only test the nav constant (major, test quality) |
| AS-054 | PASS | Admin actions check superadmin on the server, with no service role. Create, rename and delete of categories and products are scoped by venue, with the composite FK as backup |
| AS-063 | PASS | Name trimmed (1–60), venue taken from the session, RLS insert limited to own venue |
| AS-064 | PASS | Update filtered by id+venue_id. 0 rows returns notFound |
| AS-065 | PASS | The dialog always confirms and Cancel does not call the action. The confirm is only in the UI (minor) |
| AS-066 | INCONCLUSIVE | Owner reorder works. No guest route exists. The e2e only checks the DB `order("position")`. Writes are non-atomic per row and there is no tie-breaker (major) |
| AS-067 | FAIL | **blocker**: `next.config.ts` sets no `serverActions.bodySizeLimit`, so Next 16.5.1 uses a 1 MB default (`node_modules/next/dist/server/app-render/action-handler.js:513`). Uploads of 1–5 MB fail with a generic toast. The e2e uploads only a ~70-byte PNG |
| AS-068 | PASS | Only a key is sent and resolved against the server manifest. Path traversal and URL injection are rejected and tested |
| AS-069 | PASS | Magic-byte sniff plus declared type, inclusive 5 MiB limit, bucket limits as backup. Messages in sr/en |
| AS-070 | PASS | Zod plus a check that the category belongs to the venue, composite FK and RLS |
| AS-071 | PASS | Regex `^\d{1,5}([.,]\d{1,2})?$`, > 0, ≤ 99999.99. DB `numeric(10,2) check (price>0)` |
| AS-072 | INCONCLUSIVE | Owner price change works. No guest menu exists. The e2e `guestSees` helper queries with the service role and applies its own filter, so it is circular |
| AS-073 | PASS | Delete scoped by venue. `order_items.product_id` is ON DELETE SET NULL, so history is kept |
| AS-074 | INCONCLUSIVE | Hide flag is saved. Nothing filters `is_hidden` for guests yet: no guest RPC, and the RLS select ignores it. Same circular e2e as AS-072 |
| AS-075 | INCONCLUSIVE | Same as AS-074 |
| AS-076 | PASS | `formatPrice` uses a plain ASCII space and "3,50 €". The only rendering surfaces today are panel and admin; the guest surfaces are not built yet |
| AS-082 | PASS | `nextFreeNumbers` fills gaps by number. DB `unique(venue_id, number)` |
| AS-083 | PASS | Bulk insert uses consecutive free numbers. Server-side schema |
| AS-084 | PASS | Trimmed name, 1–80 characters, scoped by venue. Duplicate names allowed (minor) |
| AS-085 | PASS | 22-character base62 CSPRNG token, unbiased, DB unique. DB default is a different 64-hex format (minor) |
| AS-086 | PASS | App update paths only write name or is_active. **major**: no DB trigger prevents changing `tables.token`, so an owner can PATCH it via PostgREST. The AS-086 unit test is a tautology (`AS-085-table-qr.test.tsx:48-50`); only the e2e DB token comparison protects it |
| AS-088 | PASS | Data-URL PNG download, filename and error alert tested |
| AS-089 | PASS | The test really decodes the PNG (pngjs + jsQR) and compares it to `tableUrl` |
| AS-090 | FAIL | **blocker**: `src/lib/qr/pdf.ts:55` `dark:(x,y)=>qr.modules.get(x,y)` while `BitMatrix.get(row,col)`, and the loop calls `dark(col,r)`, so the printed QR is transposed (a mirror image). It is not a spec-conformant symbol, though jsQR tolerates it. No test inspects PDF content (text or QR); the tests check only the header and page count |
| AS-091 | FAIL | **major**: the text is editable, with a default, trim and empty check. But no test proves the edited text reaches `buildQrPdf` or the PDF; a component that ignored it would pass every test |
| AS-092 | INCONCLUSIVE | Owner toggle works and the token is kept. No guest route and no "not active" message. Nothing in the DB blocks orders on inactive tables (the planned `submit_order` RPC does not list AS-092) |
| AS-093 | INCONCLUSIVE | Reactivation keeps the token (tested). "The same printed code works again" is not owned by any future feature (F040 lists AS-092 only) |
| AS-095 | PASS | Delete scoped by venue, confirm dialog, e2e |
| AS-096 | PASS | Local `qrcode` library. The unit test stubs `fetch`, and grep finds no external QR API |
| AS-170 | PASS | 16 Unsplash-License photos. Manifest matches the files exactly. IZVORI.md stays in sync. 3 photos spot-checked online |
| AS-181 | PASS | Count shown via ICU plural, cascade via composite FK (e2e proves "2 proizvoda" and 0 remaining). **major**: the count is read at page render and can be stale; the server does not re-check. The unit tests named `test_AS_181_*` test image cleanup, not count or cascade |
| AS-182 | PASS | DB BEFORE DELETE trigger (pending, accepted, preparing, ready). FK changed to SET NULL plus a `table_name` snapshot. Real-DB tests |
| AS-183 | PASS | Server-side cap of 50, inclusive, tested by calling the real `addTables` |

## Failures and issues by severity

### Blocker
- **B1 (AS-067)**: Server Action body limit is 1 MB, but the promise is 5 MB. Fix: add `serverActions.bodySizeLimit` (about 6 MB) to `next.config.ts`; check the Next 16 key location in the docs. No test catches this.
- **B2 (AS-090)**: The PDF QR is transposed (`src/lib/qr/pdf.ts:55` together with `:117`). One-line fix: `qr.modules.get(y, x)`. No test would catch it.

### Major
- AS-091: there is no test that the custom card text reaches the PDF.
- AS-090: the PDF tests check structure only. Deleting the `drawText` calls or the QR loop would not fail any test.
- AS-066: the reorder runs as N sequential UPDATEs (`src/lib/menu/categories.ts:121-124`). A partial failure leaves duplicate positions; there is no unique constraint and no ORDER BY tie-breaker.
- AS-181: the product count in the confirmation can be stale (`categories-section.tsx:16-31`), and the server cascades whatever actually exists.
- AS-086: `tables.token` is mutable at DB level (no guard trigger, unlike the `orders.device_token` guards).
- QR base URL: `tableUrl` silently falls back to a relative `/m/<token>` when `NEXT_PUBLIC_SITE_URL` is missing at build time (`src/lib/qr/token.ts:18-19`), so printed codes would be unusable. No unit or e2e test decodes the SVG QR or asserts an absolute URL.
- AS-072/074/075, AS-066, AS-092/093: guest halves have no implementation and no owning test. The F033 e2e `guestSees` is circular. AS-093 has no future owner, and AS-092's "no ordering" half is not listed on F046.
- AS-038: the AS-038-named unit tests are nav and UI mirrors. The e2e staff loop has no positive control (it only checks that markers are absent).

### Minor
- PNG filename slug breaks Serbian letters, e.g. "Šank 3" becomes `qr-s-ank-3.png` and Đ is dropped (`src/lib/qr/qr.ts:14`).
- Table delete race: the trigger's P0001 maps to `generic` instead of `hasActiveOrders`.
- `orders_guard` relaxation lets staff set `orders.table_id = NULL` directly. `table_name` is unguarded.
- Admin category delete leaves orphaned storage images. The admin page has no image upload or gallery.
- Storage `removeObject` and `currentUrl` errors are swallowed, which can leave orphaned files.
- Category delete has no server-side confirm. Duplicate category and table names are allowed. `nextPosition` ignores DB errors.
- PDF: a truncated name can overflow by one glyph. The object URL is revoked immediately after click.
- Sidebar links to `/panel/porudzbine`, which does not exist (404).
- Test named `..._read_error_on_existing_numbers_is_generic` asserts `{ok:true}`. The AS-183 locale test is too loose.
- The token DB default (64 hex) differs from the app format (22-char base62).

## Recommended follow-up features

1. **Allow 5 MB category image uploads through Server Actions (AS-067).** Set the Server Actions body size limit in `next.config.ts` to about 6 MB, after verifying the exact Next 16 config key in the official docs. Add an e2e test that uploads a valid JPEG or PNG of about 4.9 MB through the real panel UI and asserts that `categories.image_url` is set and the image is served. Add a unit test that reads `next.config.ts` and asserts the limit is at least 5 MB plus multipart overhead, so a regression to the 1 MB default fails CI.

2. **Correct QR orientation and content verification in the print PDF (AS-090, AS-091).** Fix `qrMatrix` in `src/lib/qr/pdf.ts` so module (row, col) is read as `get(row, col)` and drawn non-mirrored. Add tests that load the produced PDF bytes, extract the text and assert that each active table's name and the (custom) card text appear. Also rasterize or reconstruct each card's QR from the drawn rectangles and assert it equals `QRCode.create(url).modules` in the same orientation; a mirror-image check must fail. Add a component test proving that the edited card text is what the PDF builder receives.

3. **Make the QR address robust (AS-085, AS-086, AS-089).** Make `tableUrl` (or the components that call it) fail loudly when `NEXT_PUBLIC_SITE_URL` is missing or not absolute. Show an error state instead of rendering a relative-URL QR, and report to Sentry. Add a test that decodes the on-screen SVG/PNG QR and asserts an absolute `https://…/m/<token>` URL. Add a DB migration with a BEFORE UPDATE trigger on `public.tables` that raises when `token` changes for non-service-role callers, plus a real-DB test that an owner PATCH of `token` is rejected. Align the DB default token format with the app's 22-char base62 (or make the guest route accept both).

4. **Atomic category reorder (AS-066).** Replace the per-row UPDATE loop with a single transactional RPC (e.g. `UPDATE … FROM unnest($ids) WITH ORDINALITY`), scoped to the caller's venue, that checks the affected row count. Add a secondary ORDER BY (created_at, id) wherever categories are listed. Add a real-DB test that a reorder either fully applies or changes nothing, and that a reorder affecting 0 rows does not report success.

5. **Fresh product count in the category delete confirmation (AS-181).** Re-fetch the category's product count when the delete dialog opens, or pass an `expectedCount` to `deleteCategoryAction` and have the server reject on mismatch with a translated message. Replace the mislabeled `test_AS_181_*` unit tests with ones that verify the count is current and that the cascade deletes exactly those products.

6. **Re-track guest-facing halves of M4 assertions (process, no code).** The validation contract is immutable, so the orchestrator should add these assertion IDs to the assertion lists of the later features that actually prove them:
   - AS-066 → F042
   - AS-072, AS-074, AS-075, AS-076 (guest surfaces) → F043
   - AS-092 (message) and AS-093 → F040
   - AS-092 (no ordering on inactive tables, enforced in the `submit_order` RPC) → F046

   Each must have an e2e that opens the real guest page or calls the real guest RPC. Fixtures that query with the service role and apply their own filters are not acceptable. These assertions must remain non-GREEN until then.

7. **M4 hardening bundle (minor).**
   - Transliterate Serbian letters in PNG filenames (strip `\p{M}`, map Đ/đ to dj) and test with "Šank 3" / "Đakovo".
   - Map the table-delete trigger's P0001 to `hasActiveOrders`.
   - Restrict the `orders_guard` table_id→NULL relaxation to trigger context (`pg_trigger_depth() > 0`) and guard `table_name`.
   - Delete category images on admin category delete.
   - Log storage remove and read errors to Sentry.
   - Add a positive owner control and a redirect/status check to the AS-038 e2e staff loop.
   - Hide or remove the `/panel/porudzbine` nav link until that page exists.
   - Fix the misnamed tables action test and tighten the AS-183 locale assertion to the exact message.

## Full lint / typecheck / test output

```
### npm run lint (exit 0)

> qr-order-easy@0.1.0 lint
> eslint .


### npm run typecheck (exit 0)

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit


### npm test (exit 0)

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  99 passed (99)
      Tests  650 passed (650)
   Start at  23:36:36
   Duration  270.83s (tests 57%, environment 27%, setup 8%, import 7%, worker 1%)

Environment  jsdom was created 99 times · 69.64s total, 27% of tracked time
             create it once per worker with pool: 'vmThreads' (keeps per-file isolation) or isolate: false (shares it across files)
             learn more: https://vitest.dev/guide/improving-performance#test-environments

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   94.25 |    91.12 |   92.12 |   95.31 |                   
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
 ...kali/[id]/meni |   65.43 |       50 |   68.42 |   66.66 |                   
  actions.ts       |   67.94 |       50 |   72.22 |   69.84 | ...10-111,125-128 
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
 ...nel/kategorije |   87.77 |    73.91 |   84.37 |      90 |                   
  actions.ts       |      78 |    53.84 |      75 |   80.95 | 31-39,69-72       
 ...anel/proizvodi |     100 |    92.85 |     100 |     100 |                   
  actions.ts       |     100 |    92.85 |     100 |     100 | 21                
 .../panel/stolovi |     100 |    93.75 |     100 |     100 |                   
  actions.ts       |     100 |    93.75 |     100 |     100 | 30                
 src/components    |   92.85 |       75 |     100 |    92.3 |                   
  ...-switcher.tsx |   92.85 |       75 |     100 |    92.3 | 31                
 ...mponents/admin |   98.96 |     84.7 |     100 |    98.9 |                   
  ...-expiring.tsx |     100 |    83.33 |     100 |     100 | 29                
  venue-card.tsx   |     100 |    92.85 |     100 |     100 | 42                
  ...u-section.tsx |   95.23 |       70 |     100 |   93.75 | 29                
  ...s-section.tsx |     100 |       80 |     100 |     100 | 37,49-66,94       
 ...mponents/panel |   93.97 |    88.59 |   94.69 |   96.23 |                   
  ...s-manager.tsx |   90.37 |    83.51 |   93.54 |    94.4 | ...55,170,232,265 
  ...s-section.tsx |     100 |       90 |     100 |     100 | 30                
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
 src/lib/menu      |   98.85 |    97.68 |     100 |     100 |                   
  ...gory-image.ts |   98.18 |    96.96 |     100 |     100 | 15,64             
  gallery.ts       |   92.85 |    85.71 |     100 |     100 | 32                
  products.ts      |   98.86 |    96.66 |     100 |     100 | 61,96             
 src/lib/panel     |     100 |    83.33 |     100 |     100 |                   
  nav.ts           |     100 |    83.33 |     100 |     100 | 24                
 src/lib/qr        |   90.62 |    84.61 |     100 |   94.11 |                   
  pdf.ts           |   88.75 |    79.31 |     100 |   92.85 | 97-101            
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 566               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 94.25% ( 1936/2054 )
Branches     : 91.12% ( 1263/1386 )
Functions    : 92.12% ( 456/495 )
Lines        : 95.31% ( 1667/1749 )
================================================================================
```
