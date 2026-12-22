# Handoff: F076 — Animacija „Kako funkcioniše“

## Status
COMPLETE

## Assertions covered
AS-005: PASS — unit (4 koraka redom, SR/EN, idle dok sekcija nije u ekranu, kašnjenja, reduced motion) + Playwright (animacija se pokreće pri skrolu, svi koraci opacity 1; reduced motion odmah vidljivo)

## Files changed
src/components/landing/how-it-works.tsx
src/components/landing/how-it-works-animation.tsx
src/lib/landing/how-it-works.ts
src/app/(marketing)/page.tsx
messages/sr.json
messages/en.json
tests/setup.ts (IntersectionObserver stub za jsdom)
tests/unit/AS-005-how-it-works.test.tsx
tests/e2e/AS-005-how-it-works.spec.ts
package.json, package-lock.json (dependency `motion`)

## Commands run
`npm i motion` (0)
`npx tsc --noEmit` (0)
`npx eslint` on changed files (0)
`npx playwright test tests/e2e/AS-005 tests/e2e/AS-001-AS-003` (0, 4 passed)
`npm test` (vitest run --coverage): 1571 passed, 1 failed (AS-030-login-live, flaky); rerun alone (0, 5 passed)

## Decisions made
- Server komponenta HowItWorks renderuje prevedene tekstove; mala klijentska komponenta radi useInView (once) + motion; useReducedMotion skraćuje trajanje i kašnjenja na 0.
- Koraci: qr, menu, cart, bell ikone iz postojećeg landing skupa; logika kašnjenja u src/lib/landing/how-it-works.ts.
- initial uvijek skriveno (izbjegnut hydration mismatch kad je reduced motion uključen).
- Funkcije bez podataka/forme/greške: feature je čisto prezentacijski, pa failure/side-effect testovi nisu primjenjivi osim provjere da su druge stranice nepromijenjene (samo page.tsx marketing dobija sekciju).
- MCP nije korišten.

## Out-of-scope work needed
Nema.

## Blockers
Nema.

## Autonomous decisions
AUTONOMOUS_DECISION: Dodan paket `motion` jer spec traži motion a nije bio instaliran.

## Notes for the next worker
- Manual scenario (lokalni server): 1) otvori /, 2) skroluj do „Kako funkcioniše“, 3) 4 koraka se redom pojavljuju (Skeniraj QR, Izaberi, Poruči, Osoblje dobija porudžbinu). Provjereno Playwrightom.
- Flaky: tests/unit/AS-030-login-live.test.ts (živa baza) pao jednom u punom pokretanju, prošao samostalno.
- Screenshot nije snimljen; Playwright test potvrđuje vidljivost.
- tests/setup.ts sada ima IntersectionObserver stub.
