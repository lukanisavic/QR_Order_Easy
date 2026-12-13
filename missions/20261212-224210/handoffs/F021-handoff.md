# Handoff: F021 — Kartice svih lokala i pretraga

## Status
COMPLETE

## Assertions covered
AS-041: PASS — unit (venues-section) + e2e: kartica ima naziv, status, datum isteka probe
AS-042: PASS — pending lokali u zasebnoj sekciji "Na čekanju" sa oznakom "Čeka odobrenje" (unit + e2e)
AS-056: PASS — pretraga ?q= po nazivu (bez obzira na velika slova/dijakritike) (unit + e2e)

## Files changed
src/app/admin/page.tsx
src/app/admin/lokali/page.tsx
src/components/admin/venue-card.tsx
src/components/admin/venues-section.tsx
src/lib/admin/venues.ts
messages/sr.json
messages/en.json
tests/unit/AS-041-venues-logic.test.ts
tests/unit/AS-041-venues-section.test.tsx
tests/unit/AS-034-area-pages.test.tsx (mock venues-section)
tests/e2e/AS-041.spec.ts

## Commands run
`npm run typecheck` (0)
`npm run lint` (0)
`npm test` (0) — 46 files, 314 tests, coverage 96.9% lines
`npx playwright test tests/e2e/AS-041.spec.ts` (0) — 2 passed (desktop-chromium, pixel-7)
Supabase MCP: not needed (no schema/RLS change; existing venues_select policy already gives superadmin all rows)

## Decisions made
- Pretraga je GET forma (?q=) filtrirana na serveru (čista funkcija u src/lib/admin/venues.ts); bez klijentskog JS-a.
- /admin/lokali re-exportuje /admin stranicu (AS-037 napomena); e2e dokazuje da vlasnik/zaposleni dobiju 200 + preusmjerenje, a HTML (anonimni, vlasnik, zaposleni) ne sadrži imena lokala.
- Nema izmjena (samo čitanje), pa nema server akcija/zod; dodatna requireRole("admin") unutar sekcije.
- Greška upita -> alert + Sentry.captureException; prazno stanje samo poruka (admin ne kreira lokale).
- Datum probe formatiran u Europe/Podgorica.

## Out-of-scope work needed
Akcije odobri/odbij/isključi i "plaćeno do" na karticama pripadaju kasnijim featurima (F104 itd.).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: kartica pokazuje samo trial_ends_at (paid_until prikaz dolazi u F104).

## Notes for the next worker
Stari `next dev` proces od ranijeg prekinutog Playwright pokretanja blokirao je port; ubijen. Manual scenario: prijava kao superadmin -> /admin vidi "Na čekanju" sekciju i kartice -> upiši dio naziva i klikni "Traži".
Screenshot nije snimljen (e2e provjerava vidljivost).
