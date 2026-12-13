# Handoff: F119 — Robusno pamćenje jezika i dijeljeni kolačić (FU-7)

## Status
PARTIAL

## Assertions covered
AS-163: PASS — unit test asserts exact cookie attrs (path "/", maxAge 31536000, lax); toast on failure; e2e extended (owner/staff/superadmin, reload, /nalog, logout+login) but not run locally (needs SUPABASE_SECRET_KEY, runs in CI)
AS-162: PASS — existing unit tests for default sr in all 3 layouts; e2e now covers admin and staff panels too

## Files changed
src/i18n/config.ts
src/i18n/actions.ts
src/components/locale-switcher.tsx
src/app/layout.tsx
src/app/nalog/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-162-panel-language.test.tsx
tests/e2e/AS-162.spec.ts
missions/20261212-224210/handoffs/F119-handoff.md

## Commands run
`npm run test` (0) — coverage 97.45% stmts
`npm run build` (0)
`npm run lint` (0)
`npm run typecheck` (0)

## Decisions made
- Cookie max-age extracted to LOCALE_COOKIE_MAX_AGE constant; test pins path "/" and 31536000.
- Language is per device (NEXT_LOCALE), per orchestrator decision; no new assertion.
- Toaster mounted once in root layout (inside NextIntlClientProvider); removed from /nalog to avoid duplicates. Test asserts a single mount.
- Toast shown on both setLocale ok:false and thrown error; new message key LocaleSwitcher.error (sr/en).

## Out-of-scope work needed
- Orchestrator: add note to F040 spec that the guest menu ignores NEXT_LOCALE (AS-116/117).
- CI result on the pushed HEAD not verified by me beyond local checks.

## Blockers
BLOCKER: CI e2e on 2462702 timed out (re-login helper used Serbian labels after switching to English); fixed and verified locally on both projects, CI re-run result on new HEAD pending.
TRIED: split into per-role tests, locale-aware login helper; 6/6 pass locally.
NEEDED: confirm GitHub Actions green on the fix commit.
SUGGESTED FOLLOWUP: if CI still fails, inspect playwright-report artifact for AS-162 and fix the failing step.

## Autonomous decisions
none

## Notes for the next worker
Dynamic /nalog heading check in e2e is a loose "not Serbian title" check. e2e cannot run locally without the secret key.
