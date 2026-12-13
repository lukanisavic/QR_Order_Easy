# M2 — Scrutiny report (Baza i autentikacija), fourth pass

_Validator: scrutiny (adversarial, read-only). Date: 2026-12-13. HEAD: 6c18775 (after F125; F126 is scheduled in M9)._
_The pass-3 report is in git history: `git show 69c137e..6c18775` / `git show 08f444e:missions/20261212-224210/milestones/M2-scrutiny.md`._
_Scope of this pass: since pass 3 (69c137e) the only code changes are in F125: `tests/unit/AS-029-rls-venue-status.test.ts`, `scripts/ci-rls-mutation.sh`, `scripts/ci-vitest-verdict.mjs`. I checked this with `git diff --stat`. The other M2 code is byte-identical to pass 3, so pass-3 verdicts for unchanged assertions carry over. One independent reviewer got only the assertion text and the file list (no handoff). I re-checked its key claims by hand._

## Verdict: PASS. 0 FAIL, 2 INCONCLUSIVE (deferred to M5 by orchestrator decision), 0 blockers

Locally: lint exit 0, typecheck exit 0, `npm test` exit 0 (43 files, 294/294; statements 97.64%, branches 95.4%). I did not run the CI mutation script myself: it needs a local Supabase stack, and `gh` is not installed, so I could not inspect run 49114158070. The claim that all mutants were killed in CI comes from the run log and handoff. I did not verify it independently, but I checked the script logic (below).

Pass-3 FU-1 is closed. Here is what the code does now:
- **Strict helpers.** `insertDenied` (`AS-029-rls-venue-status.test.ts:107`) accepts only `error.code === '42501'`. `denied` (`:106`) accepts only 42501, or no error with 0 rows. A 23505, FK or other error now fails the test.
- **The orders.insert masking is gone.** The seeded order is 36 h old (`:40-41`), so a same-day `daily_number` collision cannot occur during a status test. If a positive-control order exists today, a mutated policy yields 23505, which the strict helper also treats as a failure.
- **Trigger-blocked probes were replaced.** Owner `orders.update({status})` and staff `products.update({is_unavailable})` replace them. Deletes target dependent-free rows (`cat2`, `tbl2`).
- **Real positive control.** `test_AS_029_positive_control_active_venue_every_write_probe_succeeds` (`:171-185`) runs the same `probes` array on an active venue. It requires `error === null`, plus exactly one row for every write.
- **Admin snapshot.** Before and after the matrix, the snapshot covers all six tables, profiles and venue.
- **Mutation script** (`ci-rls-mutation.sh:89-105`):
  - It removes `venue_is_live` from `categories_insert`, `tables_insert`, `products_insert`, `orders_insert` and `service_requests_insert`.
  - It removes the whole venue binding from `order_items_insert`; there, `venue_is_live` alone is redundant through `orders_select`.
  - It also mutates `venues_update` and `profiles_select`.
  - For each mutation, all three of pending, rejected and disabled must be KILLED by an AssertionError whose message contains that probe's label (`ci-vitest-verdict.mjs`). Hook and network errors count as OTHER, not as kills.
  - After a restore, all three tests must pass again. The final `pg_policies` md5 must equal the snapshot taken at the start. Any miss sets the exit code to non-zero. The script runs in CI (`.github/workflows/ci.yml:38`).

## Per-assertion results

| AS | Result | Severity | Reason |
|---|---|---|---|
| AS-024 | PASS | — | Unchanged since pass 3 (4-field form/action/e2e; rollback `{error}` and fail-closed throttle tested). |
| AS-025 | PASS | minor | Unchanged; the `profiles_username_key` match is tested only with a hand-written message string. |
| AS-026 | PASS | — | Unchanged (GoTrue `code` only; live test). |
| AS-027 | PASS | minor | Unchanged. |
| AS-028 | PASS | — | Unchanged. |
| AS-029 | PASS | minor | Pending-venue RLS matrix is now strict, with a positive control and per-policy mutation proof (test.ts:187-223, sh:89-105). `/na-cekanju` gate is covered by unit and e2e tests (unchanged). Minors listed below. |
| AS-030 | PASS | — | Unchanged. |
| AS-031 | PASS | — | Unchanged. |
| AS-032 | PASS | minor | Unchanged. The throttle race and lockout weakness are open and scheduled as F126 (M9). |
| AS-034 | PASS | — | Unchanged. |
| AS-035 | PASS | major (fragile) | Unchanged; cookie replay still untested, scheduled in F124 (M9). |
| AS-036 | PASS | — | Unchanged. |
| AS-037 | PASS | — | Unchanged. |
| AS-038 | PASS | minor | Unchanged (layout-only gate). |
| AS-039 | PASS | minor | Disabled-venue matrix is the same strict test. `profiles_select` mutation is killed on the `${status} profiles` check (test.ts:199-201). `/iskljucen` gate is covered by unit and e2e tests (unchanged). |
| AS-045 (partial) | PASS | minor | Rejected-venue matrix is the same strict test, and the `/na-cekanju` gate is covered by e2e. "Superadmin can reject" belongs to M3 and is not judged here. |
| AS-057 | PASS | minor | Unchanged; `data ?? []` reads are scheduled in F124. |
| AS-058 | PASS | — | Unchanged since pass 3 (closed). |
| AS-059 | PASS | minor | Unchanged. |
| AS-060 | INCONCLUSIVE | — | No guest path yet; deferred to M5 (F047). |
| AS-061 | INCONCLUSIVE | — | Deferred to M5 (F050). |
| AS-062 | PASS | minor | Unchanged. |
| AS-081 | PASS | — | Unchanged. |
| AS-161 | PASS | minor | Unchanged (revokeOthers-failure message is in F124). |
| AS-162 | PASS | — | Unchanged. |
| AS-163 | PASS | — | Unchanged. |

**Count:** PASS 24, FAIL 0, INCONCLUSIVE 2 (deferred by decision).

### Policies with `venue_is_live` that are not mutation-proven (checked; not failures)
- **`*_select` for the six venue tables.** Removing `venue_is_live` here would change behaviour. The policies are not mutated, but the matrix asserts `rowCounts == 0` directly against seeded rows, and the positive control shows those rows are visible on an active venue. A removal would be caught.
- **`*_update` / `*_delete` for categories, tables, products, orders and service_requests, and `order_items_select/update/delete`.** Removing `venue_is_live` from one of these alone is not observable: the SELECT policy, or `orders_select` inside `exists()`, still applies. If both were weakened together, the read checks and the snapshot would catch it.

## Minor findings (F125 code)
- **Weak local-only guard.** `ci-rls-mutation.sh:8` matches `*localhost*` / `*127.0.0.1*` as a substring of the whole URL, so a remote URL with `localhost` in its password or query passes the guard. It should match the host part.
- **Ambiguous kill label.** The `profiles` label also appears in `profiles.update(staff row)` and could appear in snapshot-diff text, so a kill could be credited to the wrong check. `"<status> profiles"` would be unambiguous.
- **Restore not tied to the migrations.** Restore uses the `pg_policies` state at script start (after `npm test` on the same stack), not the migration text. This is harmless while no test runs DDL.
- **Trigger refusals look like RLS refusals.** `denied()` also accepts 42501 raised by guard triggers (`products_guard`, `orders_guard`, `venues_guard`, `service_requests_guard`). Today the shared positive control prevents a trigger-blocked probe from hiding in the matrix. That only holds while both use the same `probes` array.
- **`mkUser` retry flake.** The retry repeats `createUser` after a network error. If the first create succeeded, the retry fails with "already registered" and aborts `beforeAll`. `afterAll` ignores cleanup errors, so leftover data is possible on failure.
- **Trial venue coverage is thin.** The trial test checks only owner reads: no staff reads and no write probes.
- **`order_items_insert` mutation removes the whole rule.** It proves the rule matters, not the venue-status part. That part is redundant, and the redundancy is documented in the script.

## Still open from pass 3 (scheduled, not re-raised as new FUs)
- **Throttle (F126, M9).** The check-then-record race and the per-identifier lockout are open, and SQL counter semantics are only partly tested. Further gaps:
  - Registration records validation failures.
  - The `x-forwarded-for` trust assumption.
  - Username and email are separate keys.
  - The cleanup query has no index.
- **`daily_number` trigger (F047, M5).** It runs under the caller's RLS, so the guest RPC must be SECURITY DEFINER. The F047 spec was updated.
- **Pass-2 minors (F124, M9).** `getVenueAccess` silently swallows DB errors, gate tests cover only the layout, there are `data ?? []` reads, and the e2e seed does not check errors.

## Recommended follow-up features

**FU-1 (minor; can be folded into F124 in M9): tighten the mutation harness and the status matrix.**
- In `scripts/ci-rls-mutation.sh`, parse the host from `DB_URL` and allow only exactly `127.0.0.1` or `localhost`.
- Rename the profiles kill label to a unique string such as `"<status> profiles-read"`, and pass the matching label.
- Before the first mutation, reset policies from the migration files (or compare the starting snapshot with a fresh `supabase db reset`), so the restore baseline is provably the migrations.
- In `AS-029-rls-venue-status.test.ts`:
  - Make `mkUser` idempotent on retry by looking up an existing user by email first.
  - Fail `afterAll` loudly on cleanup errors.
  - Extend the trial test to staff reads and to the full write probe matrix, with success expected.

  Acceptance: the CI `verify` job is green, and the handoff shows a deliberately non-local URL containing `localhost` in its password being refused.

---

## Appendix A/B/C — local `npm run lint`, `npm run typecheck`, `npm test` (HEAD 6c18775, live DB from .env.local)

```

> qr-order-easy@0.1.0 lint
> eslint .

LINT_EXIT 0

> qr-order-easy@0.1.0 typecheck
> tsc --noEmit

TC_EXIT 0
TEST_EXIT 0

> qr-order-easy@0.1.0 test
> vitest run --coverage


 RUN  v5.1.2 C:/Users/Korisnik/Desktop/QR_Order_Easy/exexutor/QR_Order_Easy
      Coverage enabled with v8


 Test Files  43 passed (43)
      Tests  294 passed (294)
   Start at  14:20:07
   Duration  164.47s (tests 76%, environment 14%, setup 6%, import 3%, worker 1%)

    Isolate  43 workers spawned · ~660ms startup each (spawn + environment, per file)
             at least ~27.72s faster with isolate: false — reuses workers across files instead of one per file

[34m % [39m[2mCoverage report from [22m[33mv8[39m
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   97.64 |     95.4 |   95.83 |   97.96 |                   
 ...(auth)/prijava |   97.61 |       90 |   88.88 |     100 |                   
  actions.ts       |   96.55 |    85.71 |   83.33 |     100 | 25                
  page.tsx         |     100 |     87.5 |     100 |     100 | 16                
 src/app/iskljucen |      75 |      100 |      50 |   71.42 |                   
  page.tsx         |      75 |      100 |      50 |   71.42 | 10-11             
 src/app/nalog     |   94.73 |      100 |    90.9 |   94.28 |                   
  page.tsx         |   71.42 |      100 |      50 |   66.66 | 8-9               
 src/components    |   92.85 |       75 |     100 |    92.3 |                   
  ...-switcher.tsx |   92.85 |       75 |     100 |    92.3 | 31                
 src/config        |     100 |       75 |     100 |     100 |                   
  site.ts          |     100 |       75 |     100 |     100 | 29-31             
 src/lib/auth      |   98.62 |    95.23 |     100 |   99.44 |                   
  ...e-password.ts |   97.43 |     90.9 |     100 |     100 | 48-49,85          
  login.ts         |   97.36 |    97.14 |     100 |     100 | 33                
  ...ster-owner.ts |   97.82 |     92.3 |     100 |   97.56 | 47                
  ...ess.server.ts |     100 |    91.66 |     100 |     100 | 21                
 src/lib/supabase  |   95.08 |    95.23 |    90.9 |   94.44 |                   
  ...base.types.ts |       0 |      100 |     100 |       0 | 563               
  route-guard.ts   |     100 |     90.9 |     100 |     100 | 13                
  server.ts        |   85.71 |      100 |      75 |   83.33 | 11                
  session.ts       |   96.66 |      100 |    87.5 |   96.15 | 14                
-------------------|---------|----------|---------|---------|-------------------

=============================== Coverage summary ===============================
Statements   : 97.64% ( 497/509 )
Branches     : 95.4% ( 332/348 )
Functions    : 95.83% ( 115/120 )
Lines        : 97.96% ( 433/442 )
================================================================================
```
