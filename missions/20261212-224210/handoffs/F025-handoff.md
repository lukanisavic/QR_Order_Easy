# Handoff: F025 — Superadmin postavlja novu lozinku vlasniku

## Status
COMPLETE

## Assertions covered
AS-040: PASS — unit (logika, akcija, forma) + Playwright (desktop i pixel-7): superadmin postavlja novu lozinku, vlasnik se prijavljuje novom, stara ne radi, vlasnik drugog lokala nepromijenjen.

## Files changed
src/lib/admin/reset-owner-password.ts
src/app/admin/lokali/[id]/lozinka/actions.ts
src/app/admin/lokali/[id]/lozinka/page.tsx
src/app/admin/lokali/[id]/lozinka/loading.tsx
src/app/admin/lokali/[id]/lozinka/reset-password-form.tsx
src/components/admin/venues-section.tsx (link "Nova lozinka vlasnika" na kartici lokala)
messages/sr.json, messages/en.json
tests/unit/AS-040-reset-owner-password.test.ts, AS-040-reset-owner-password-action.test.ts, AS-040-reset-password-form.test.tsx
tests/e2e/AS-040.spec.ts

## Commands run
`npm test` (0) — coverage ~95% lines
`npx tsc --noEmit` (0)
`npm run lint` (0)
`npx playwright test tests/e2e/AS-040.spec.ts` (0) — 2 passed

## Decisions made
- Nema stranice detalja lokala pa je ruta /admin/lokali/[id]/lozinka dostupna linkom na kartici lokala.
- Uloga superadmin provjerava se na serveru prije kreiranja admin klijenta; lozinka se postavlja preko auth.admin.updateUserById samo za profil role=owner sa tim venue_id. Nema promjena šeme/RLS (Supabase MCP nije korišten).
- Dijalog potvrde prije postavljanja; forma bez react-hook-form (konzistentno sa F024).
- Postojeće sesije vlasnika se ne poništavaju (admin API zahtijeva JWT korisnika).

## Out-of-scope work needed
Opciono: poništavanje aktivnih sesija vlasnika nakon reseta.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: react-hook-form izostavljen zbog konzistentnosti sa postojećim formama.

## Notes for the next worker
Manual scenario: 1) prijava kao superadmin, /admin/lokali, klik "Nova lozinka vlasnika"; 2) unos nove lozinke dvaput, potvrda; 3) vlasnik se prijavljuje novom lozinkom (pokriveno e2e).
