# Handoff: F183 — Kontakt forma čuva unos poslije greške + pravi submit e2e

## Status
COMPLETE

## Assertions covered
AS-013: PASS — pravi e2e submit (bez mock-a) prikazuje potvrdu, red je u bazi; unit testovi zeleni
AS-014: PASS — pravi e2e: greška uz prazno polje, ostala polja zadržavaju vrijednosti; bez popravke taj e2e pada (Expected "Test Lokal Kafe", Received "")

## Files changed
src/lib/landing/contact.ts
src/app/(marketing)/actions.ts
src/components/landing/contact-form.tsx
playwright.config.ts
tests/e2e/AS-013-AS-014-contact-submit.spec.ts
tests/unit/AS-013-contact-action.test.ts
tests/unit/AS-013-AS-014-contact-form.test.tsx

## Commands run
`npx playwright test tests/e2e/AS-013-AS-014-contact-submit.spec.ts --project=desktop-chromium` (0, 2 passed)
Isti e2e sa vraćenom starom contact-form.tsx (1, test 014 pada: polja ispražnjena)
`npx vitest run` affected + AS-002/AS-003 i18n (0, 73 passed)
`npx tsc --noEmit`, `npx eslint` (0)
`npm test` (puni suite sa coverage: 235 files pass, 2 pala zbog timeout-a žive baze; oba prolaze sama, 19 passed)
Supabase MCP execute_sql: provjera zaostataka (0 test poruka, 0 redova ograničenja 203.0.113.*, contact_messages ukupno 0)
git push, CI provjera preko curl

## Decisions made
- Akcija (ne lib) dodaje `values` u ContactResult pri svakoj grešci (validacija, throttle, generic); forma koristi `defaultValue`, pa React 19 reset vraća unos. Lib testovi ostaju netaknuti.
- Opciono "sve greške odjednom" nije rađeno (nije obavezno).
- E2E ne šalje email: webServer.env u playwright.config.ts postavlja RESEND_API_KEY, CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL na prazno (dotenv ne prepisuje postojeće), pa email put vraća not_configured. Port 3000 je bio slobodan (server nije reuse-an).
- Test poruka ima e-mail test-e2e-f183-<sfx>@example.invalid; brisanje samo ako ga prepoznaje isTestContactMessage; red ograničenja se briše preko auth_throttle_clear sa jedinstvenim x-forwarded-for IP-om (203.0.113.x); greška čišćenja ruši test i provjerava se da red nije ostao.
- Bez promjena šeme/migracija.

## Out-of-scope work needed
- Lokalno uz reuseExistingServer: ako već radi dev server na 3000 sa pravim RESEND ključem, e2e bi poslao pravi email. U CI-ju se uvijek pokreće novi server.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Nisu rađene sve greške odjednom (opciono u spec-u).

## Notes for the next worker
- Flaky pod punim suite-om (timeout žive baze, prolaze sami): tests/unit/AS-081-rls-policies.test.ts, tests/unit/AS-108-AS-118-AS-120-AS-121-AS-176-submit-order-robustness-live.test.ts.
- Commit koda: bd6179b; CI status naveden u izvještaju orkestratoru.
