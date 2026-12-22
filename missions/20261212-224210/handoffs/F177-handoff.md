# Handoff: F177 — Rezervisan domen osoblja + sitne M7 popravke (FU-8, FU-9)

## Status
COMPLETE

## Assertions covered
AS-144: PASS — registerSchema.email odbija `@staff.qr-order-easy.invalid` (bez obzira na velika/mala slova) ključem `emailReserved`; unit + live test (registracija odbijena, ime osoblja i dalje slobodno)
AS-141: PASS — live test sada provjerava da cron komanda poziva `delete_old_orders()` i granicu 7d+1h (briše se) / 6d23h (ostaje), i za porudžbine i za zahtjeve
AS-146: PASS — neuspjela odjava nakon promjene lozinke: jedan ponovni pokušaj, pa `{ok:true, warning:"sessionsNotRevoked"}` + Sentry + toast upozorenja
AS-149: PASS — e2e koristi tačno poklapanje (`toHaveText("1")` na `dd`); odluka "bez odbijenih" zapisana u kodu
AS-154: PASS — live test sada provjerava i `today: 1` za vlasnikov lokal
AS-160: PASS — sonda vraća `command`; live test traži tačno allow-listu `delete-old-orders`, `purge-cron-history` i da nijedna komanda ne dira lokale
AS-185: PASS — kad se logo ne može ugraditi: obavijest vlasniku (`qr-pdf-logo-notice`), Sentry poruka sa razlogom, PDF se i dalje pravi
AS-187: PASS — date input ima `min` (danas, Podgorica) i `max` (+10 godina); server odbija datum preko +10 godina
AS-188: PASS — prazno stanje liste pokriva i plaćene lokale (sr + en)
AS-052: PASS — live test: odbijena porudžbina se ne broji u ukupnom broju platforme (ni u dnevnim redovima); odluka zapisana u `platform-stats.ts`

## Files changed
src/lib/auth/register-schema.ts
src/lib/auth/staff.ts
src/lib/admin/venue-plan.ts
src/lib/admin/platform-stats.ts
src/lib/stats/owner-stats.ts
src/lib/qr/logo.ts
src/lib/qr/pdf.ts
src/components/admin/venue-plan-actions.tsx
src/components/panel/qr-pdf-export.tsx
src/components/panel/staff-list.tsx
messages/sr.json
messages/en.json
supabase/migrations/20261231170000_cron_jobs_probe_command.sql
tests/e2e/AS-149-AS-150-AS-153-owner-stats.spec.ts
tests/unit/AS-024-register-schema.test.ts
tests/unit/AS-032-login-throttle.test.ts
tests/unit/AS-046-venue-plan-logic.test.ts
tests/unit/AS-049-plan-action.test.ts
tests/unit/AS-049-plan-state-machine.test.ts
tests/unit/AS-052-admin-global-stats-live.test.ts
tests/unit/AS-141-retention-live.test.ts
tests/unit/AS-143-AS-144-AS-033-staff-live.test.ts
tests/unit/AS-145-staff-list.test.tsx
tests/unit/AS-145-staff-manage-logic.test.ts
tests/unit/AS-154-owner-home-summary-live.test.ts
tests/unit/AS-160-expired-trial-keeps-working-live.test.ts
tests/unit/AS-150-top10-name-grouping.test.ts (new)
tests/unit/AS-185-logo-notice.test.tsx (new)
tests/unit/AS-187-AS-188-bounds-and-empty-text.test.tsx (new)
missions/20261212-224210/handoffs/F177-handoff.md

## Commands run
`npx tsc --noEmit` (0)
`npx eslint src tests` (0)
`npm test` (vitest run --coverage, full suite, foreground): 1563 passed, 1 failed (AS-024-register-owner-live, flaky, passes alone 2x) (1; coverage run 1) — first full run completed with exit 0 but summary was cut by tail, so it was rerun with the log kept
`npx vitest run` of the new/changed files alone (0)
Rollback proof of probe migration via `mcp__supabase__execute_sql` (begin ... rollback), then `mcp__supabase__apply_migration` cron_jobs_probe_command (exactly one history entry, one repo file)
`mcp__supabase__list_migrations`, `mcp__supabase__execute_sql` for leftovers (none from this run)
Without-fix proof: `git stash push -- src messages`, ran the 6 new/changed test files: 10 tests FAILED, then `git stash pop`

## Decisions made
- Reserved domain constant moved to `register-schema.ts` (avoids a circular import with `staff.ts`, which re-exports it). Only `registerOwner` (also used by superadmin create-venue) creates auth users from user-supplied email; the superadmin bootstrap uses an env email and is not user-supplied.
- Orders count excludes rejected everywhere: already enforced by the DB (`daily_venue_stats.orders_count` is not incremented for rejected; F169 migration). Recorded as `ORDERS_TOTAL_EXCLUDES_REJECTED` plus comment in `platform-stats.ts`, plus an AS-052 live test with a rejected order. No SQL change needed for AS-052.
- AS-141/AS-160 probe: `cron_job_schedules()` return type changed (drop + create, `command` column added); service_role only, anon/authenticated revoked. Live history has exactly one entry `cron_jobs_probe_command`, matching `20261231170000_cron_jobs_probe_command.sql`.
- AS-146: revoke is retried once; if it still fails the password change is kept (cannot be undone) and the result is success with a warning. Access-token lifetime documented in code (JWT expiry, default 1 hour); not shortened because it is a project-wide Supabase auth setting.
- AS-187 upper bound: today + 10 years (`MAX_PAID_YEARS`), enforced on both server and UI. Existing tests that used `2999-..` as a markPaid date now use a relative date (`FAR_PAID`, current year + 5).
- AS-185: `loadVenueLogo` gets an `onFail(reason)` callback and `buildQrPdf` an `onLogoFailed` callback; the component shows the notice and sends `Sentry.captureMessage(..., "warning")` with a reason (foreign_url, http_NNN, size, unknown_format, webp_convert, fetch_error, embed).
- Top 10 grouping by `name_snapshot`: `daily_product_stats` has no product id and old orders (and their items) are deleted after 7 days, so ids cannot be backfilled. Documented the limitation in code (`topProducts`) and fixed it in a unit test; no schema change.
- AS-032 throttle flakiness: the test did ~100 sequential rpc writes (writes are deliberately not retried by live-fixtures). Changed the loops to `Promise.all` (independent inserts) without touching timeouts. Root cause not proven from logs (F176 only recorded "3 failed"); the file passed 3/3 alone and in the full suite this run.

## Out-of-scope work needed
- Top 10 by product id (rename/duplicate-name accuracy) needs `product_id` in `daily_product_stats` + trigger changes; only worthwhile if the owner reports it.
- `src/lib/supabase/database.types.ts` has no entry for `cron_job_schedules` (probe is used only through untyped `rpc`), so not regenerated.
- Flaky `tests/unit/AS-024-register-owner-live.test.ts` (test_AS_028...) failed once in a full run (registerOwner returned not ok after 20 s, likely a transient createUser/network error; passes alone).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: upper bound for "paid until" set to 10 years; spec only said "an upper bound".
AUTONOMOUS_DECISION: AS-146 chose "success with warning after one retry" (one of the two options in FU-9).
AUTONOMOUS_DECISION: Top 10 limitation documented rather than fixed (no product id available, no cheap schema fix).

## Notes for the next worker
- Tools used: Supabase MCP (`execute_sql` for rollback proof and leftover check, `apply_migration`, `list_migrations`).
- Leftover check: the live DB has older `test-f012/f15/f031` users/venues from Dec 13-20 (not from this run); nothing from this run remains.
- Windows: the harness backgrounds foreground commands after 180 s; piping a long vitest run through `tail` shows nothing until it ends. Redirect to a file instead.
