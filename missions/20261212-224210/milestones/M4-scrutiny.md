# M4 Scrutiny — Meni, stolovi i QR (vlasnik) — pass 3

Mission: 20261212-224210. Date: 2026-12-14. Reviewer: scrutiny-validator (read-only).
Scope: all M4 assertions, with focused re-review of the pass-2 follow-ups F140 (AS-067 Safari),
F141+F143+F144 (AS-066 reorder RPC), F142 (AS-091 UI-to-PDF). Six parallel per-feature reviewers
ran on code+assertions alone (no worker handoffs passed in). Findings below are my own, cross-checked
against the code and against CI.

**Overall verdict: PASS.** All three pass-2 blockers/majors are genuinely fixed and now covered by
tests that would fail if the behaviour regressed:
- AS-067 (was blocker): Safari/WebKit now falls back WebP->JPEG and a real WebKit (Desktop Safari +
  iPhone) Playwright project exercises the upload in CI.
- AS-066 (was major): reorder is now a single self-validating SECURITY INVOKER RPC (locks all venue
  rows, rejects empty/duplicate/partial/foreign lists, RAISEs+rolls back on row-count mismatch); a
  real-DB vitest proves rejection leaves positions unchanged and it is NOT silently skipped in CI.
- AS-091 (was major): a UI test types custom text, captures the real Blob from URL.createObjectURL,
  parses the PDF bytes, and asserts the custom text is present and the default absent.

Guest-facing halves of AS-072/074/075 (and the guest side of AS-092) are not built this milestone
(guest menu is M5) and remain INCONCLUSIVE — they are already tracked to M5 features.

Lint: clean (exit 0). Typecheck: clean (exit 0).
Local full-suite `npm test` exited 1 with two NON-code failures (see "Test run" below): the AS-086
live-DB test's beforeAll timed out reaching the remote Supabase from this machine (environmental;
`have` was true because .env holds keys), and the known-flaky AS-092 error-path unit test.
CI run on commit 9ec4511 — the identical code tree under review (the only two local commits ahead of
origin touch mission files only) — is GREEN for both `verify` (local Supabase stack: lint, typecheck,
npm test incl. the AS-066/AS-086 live tests + RLS mutation proof, build) and `e2e` (chromium +
desktop-safari + iphone). Verified via the GitHub checks API. CI coverage: 93.97% stmts / 90.45%
branches (reported by F140/F144 and consistent with pass-2 93.95%).

## Assertion results

| ID | Result | Reason |
|---|---|---|
| AS-038 | PASS | Server-side `requireRole("panel")` in panel layout + `PageGuard` on all six owner page groups; staff redirected to /osoblje. Direct-URL e2e (AS-037.spec) proves no content leak. (Behavioural tests are tagged test_AS_038 but filed under AS-034/AS-037 — discoverability nit only.) |
| AS-054 | PASS | Superadmin edits any venue via RLS `is_superadmin()` session (not service key); venue_id bound server-side; e2e proves cross-venue create/edit/delete works AND the other venue stays untouched |
| AS-063 | PASS | Scoped create via shared zod schema; logic+action+manager+e2e |
| AS-064 | PASS | Scoped rename; 0-rows -> notFound; e2e asserts DB |
| AS-065 | PASS | Delete always routes through confirm dialog; confirm disabled until fresh count loads |
| AS-066 | PASS | FIXED. Self-validating RPC (20261214081452) wins over F137 (20261214071119) in filename order; real-DB test runs in CI (CI_REAL_DB=1 + setup.ts throws if keys missing). Low: no unique(venue_id,position) constraint (not reachable via reorder path) |
| AS-067 | PASS | FIXED. image-compress.ts:46-53 WebP->JPEG fallback; path ext follows real blob type; server re-sniffs magic bytes; WebKit Playwright projects run green in CI e2e |
| AS-068 | PASS | Gallery selection validated against fixed key allow-list; only known relative path written; traversal/arbitrary URL rejected |
| AS-069 | PASS | Client rejects >5 MB/wrong type with Serbian message; server re-sniffs + size-checks + deletes bad object; bucket limits as backstop |
| AS-070 | PASS | Validates name/opt-desc/price/category; category-belongs-to-venue check; scoped insert |
| AS-071 | PASS | `parsePriceInput` regex + range, enforced server-side in shared lib; rejects 3 decimals/0/neg/NaN/strings, accepts comma |
| AS-072 | INCONCLUSIVE | Owner-side price-change write path exists + tested; guest-visible-on-next-open half is M5 (F043) |
| AS-073 | PASS | Hard delete scoped id+venue; notFound on 0 rows; e2e asserts DB |
| AS-074 | INCONCLUSIVE | Owner-side hide write path exists + tested; guest-hidden half is M5 (F043) |
| AS-075 | INCONCLUSIVE | Owner-side unhide write path exists + tested; guest-visible half is M5 (F043) |
| AS-076 | PASS | `formatPrice` -> "3,50 €" (comma decimal, dot thousands, trailing euro); used on panel+admin (shared component). "Everywhere" only partly exercised until guest/cart surfaces land (M5) |
| AS-082 | PASS | nextFreeNumbers fills lowest gap; default "Sto N"; per-row token; e2e fills gap after delete |
| AS-083 | PASS | addTables inserts N consecutive free numbers via shared schema (client+server) |
| AS-084 | PASS | Scoped rename; notFound/forbidden/generic mapped |
| AS-085 | PASS | 22-char base62 CSPRNG token (rejection sampling), DB `unique` + default. Low: DB CHECK is length-only, so an owner's direct PostgREST insert could set a weak but self-scoped token |
| AS-086 | PASS | BEFORE UPDATE trigger blocks any token change when auth.uid() is set (owner/staff/superadmin); live test runs in CI (not silently skipped). Low: only owner-block + service-role-allow paths asserted; superadmin-block path relies on the trigger mechanism, not a test |
| AS-088 | PASS | data:image/png via local qrPngDataUrl + <a download>; filename sanitized; failure path tested |
| AS-089 | PASS | Real decode: PNG read with pngjs, decoded with jsQR, asserted === tableUrl(token); two tokens -> two URLs |
| AS-090 | PASS | Active-only filter at layout AND server query (both tested); orientation proven by rebuilding modules from drawn PDF squares + asymmetry check; name/text/diacritics read from bytes |
| AS-091 | PASS | FIXED. UI test types "Dobrodošli", captures real Blob, parses PDF bytes; asserts custom present + default absent. A DEFAULT_CARD_TEXT regression fails it |
| AS-092 | PASS | Owner side: setTableActive updates only is_active, never token; e2e asserts token unchanged. Guest "code not active" page is M5 (INCONCLUSIVE). NOTE: the error-path unit test test_AS_092_failure_action_error_and_network_show_toast is flaky (see majors) |
| AS-093 | PASS | Reactivate sets is_active:true only; token immutability (AS-086) guarantees same printed code |
| AS-095 | PASS | Scoped delete; notFound/forbidden/generic mapped; RLS limits delete to owner/superadmin |
| AS-096 | PASS | Local `qrcode` only; grep finds no external QR host; on-screen SVG rasterised + jsQR-decoded to the exact absolute URL; tableUrl throws on missing/relative SITE_URL. Minor: decode test coupled to current SVG path output |
| AS-170 | PASS | Manifest records author/author URL/Unsplash source URL/license; IZVORI.md asserted byte-identical to manifest; files verified WEBP <=800px. Minor: license==GALLERY_LICENSE sub-check is tautological; "commercial-free" rests on a trusted constant |
| AS-181 | PASS | Count re-fetched on dialog open (proven not-stale by a targeted test); cascade proven by FK on delete cascade AND an e2e DB assertion |
| AS-182 | PASS | BEFORE DELETE trigger raises P0001 for non-superadmin when a non-(served/rejected) order exists; FK -> set null + table_name snapshot preserves history; live test proves both block and allow; e2e proves owner sees reason. Minor: a trigger-race maps to generic, not hasActiveOrders |
| AS-183 | PASS | <=50 enforced in shared schema, server-side before insert; 51/100/100000/"51" -> countTooMany, message contains "50"; exactly-50 inserts 50 |

## Failures and issues by severity

### Blocker
- None. The pass-2 blocker (AS-067 Safari) is fixed and proven by a WebKit CI e2e.

### Major
- **AS-092 error-path unit test is flaky (test quality, not behaviour).**
  `tests/unit/AS-092-qr-deactivate.test.tsx` test_AS_092_failure_action_error_and_network_show_toast
  failed in a clean local run (expected the second "Došlo je do greške..." toast, got the first
  "Nemate dozvolu..."). Cause is a useTransition/`disabled={pending}` double-click race: the test
  clicks the toggle, awaits the first toast, then clicks the SAME button again before React flips
  `pending` back to false, so the second click lands on a still-disabled button (no-op) and the
  second waitFor never sees the second toast. It passes in CI and when run alone, but a
  non-deterministic test in the suite undermines the "would fail if behaviour broke" guarantee and
  can mask a real regression on the repeated-failure error path. Should be stabilized.

### Minor / Low (hardening — none block the milestone)
- No `unique(venue_id, position)` on categories; the reorder RPC cannot create duplicates, but the DB
  does not structurally forbid them via other paths. (20261213100000_menu.sql)
- `tables.token` DB CHECK is length-only (`char_length >= 22`), not base62/format; an owner's direct
  PostgREST insert could choose a weak but self-scoped 22-char token. (20261213110000_tables_orders.sql)
- AS-086 trigger covers staff/superadmin by mechanism, but only the owner-block and service-role-allow
  paths are asserted by a test; add a superadmin-blocked assertion.
- AS-170 "free for commercial use" is an unverifiable trusted constant; only the per-image source
  recording is meaningfully tested.
- AS-076 "prices everywhere" is only exercised on panel+admin; revisit when guest/cart surfaces land.
- AS-096 SVG-rasterise test is coupled to the current `qrcode` SVG output (hard-parses M/m/h path
  commands with non-null assertions); a library change would make it throw rather than diagnose.
- Orphaned Storage objects: on a successful image replace, a failed delete of the OLD object is
  swallowed; on a failed confirm the client does best-effort removal only.
- AS-182 trigger-race path maps to `generic` instead of the specific `hasActiveOrders` message
  (primary pre-check path already returns the specific message).

## Recommended follow-up features

1. **Stabilize the AS-092 repeated-failure toast test (major, test quality).** Rework
   test_AS_092_failure_action_error_and_network_show_toast so the second toggle click is not issued
   while the first useTransition is still pending (e.g. await the button becoming enabled again
   before the second click, or assert the error-path via separate renders). The test must
   deterministically prove that a second network-failed toggle shows the generic error toast and does
   not show success. A regression that swallows the second failure must fail it reliably.

2. **M4 pass-3 hardening bundle (minor/low; fold into F139 or a sibling).**
   - Add `unique(venue_id, position)` (deferrable initially deferred) on categories.
   - Tighten `tables.token` with a format CHECK (`^[0-9A-Za-z]{22}$`) or a trigger forcing the DB
     default for non-service-role inserts.
   - Add a live-DB assertion that a superadmin JWT is also blocked from changing a table token.
   - Delay/clean up orphaned Storage objects on failed replace; surface failures instead of swallowing.
   - Map the AS-182 delete-trigger race to the specific `hasActiveOrders` message.
   - Decouple the AS-096 decode test from the exact `qrcode` SVG path syntax.

## Test run

Environment note: this machine's full `npm test` exited 1 due to (a) AS-086 live test beforeAll
HookTimeoutError (30s) reaching the REMOTE Supabase — environmental, not a code defect; and (b) the
flaky AS-092 test above. The canonical gate is CI, which runs the live tests against a local Supabase
stack and is GREEN on the reviewed code.

```
### npm run lint
exit 0

### npm run typecheck
exit 0

### npm test  (local machine)
 ❯ tests/unit/AS-086-table-token-immutable-live.test.ts (3 tests | 3 skipped) 50094ms
   FAIL > F136 token stola je nepromjenjiv (živa baza)
   HookTimeoutError: Hook timed out in 30000ms.  (beforeAll venues insert -> remote Supabase unreachable)
 ❯ tests/unit/AS-092-qr-deactivate.test.tsx (9 tests | 1 failed) 1736ms
   × test_AS_092_failure_action_error_and_network_show_toast
     expected toast.error("Došlo je do greške. Pokušajte ponovo.")
     received toast.error("Nemate dozvolu za ovu radnju.")   (second click hit disabled button)

 Test Files  2 failed | 105 passed (107)
      Tests  1 failed | 688 passed | 3 skipped (692)
   Duration  691.16s
 TEST_EXIT=1

### CI (commit 9ec4511 = reviewed code tree; GitHub checks API)
 verify: completed / success
 e2e:    completed / success   (projects: desktop-chromium, desktop-safari, iphone)
```
