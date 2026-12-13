# F112: Učvršćivanje Sentry/objave i čišćenje testova (M1 scrutiny FU-A..FU-E)

**Milestone:** M9 — Završno: demo, testovi, brzina, objava
**Estimated worker time:** 45 minutes
**Depends on:** F110
**Follow-up of:** F110 (milestones/M1-scrutiny.md, drugi prolaz, FU-A..FU-E — neblokirajuće)

## Assertion IDs covered
- AS-167: Greške na serveru i u browseru se bilježe u Sentry.
- AS-168: Aplikacija je objavljena na Vercel adresi i automatski se ponovo objavljuje nakon izmjene na glavnoj grani.
- AS-036: Neprijavljen korisnik koji otvori adresu bilo kog panela biva preusmjeren na prijavu.

## Follow-up scope (from M1-scrutiny.md, drugi prolaz)
Implementirati FU-A, FU-B, FU-C, FU-D i FU-E iz `missions/20261212-224210/milestones/M1-scrutiny.md`.
- Iz M1-ux.md: dodati tamnu, prevedenu stranicu `src/app/not-found.tsx` (srpski podrazumijevano); `/api/version` mora zaobići Vercel edge keš (`dynamic = "force-dynamic"` i/ili `CDN-Cache-Control: no-store`).

## Clarified implementation
Naslijeđeno od F110 / F006 / F007 / F107.

## Definition of done
Naslijeđeno od F110, plus: dokaz da prava greška iz žive aplikacije stiže u Sentry (server i browser); smoke test objave radi u CI nakon produkcijske objave; /api/version dinamičan; proxy testovi pooštreni; lint, typecheck, test (≥90%), build prolaze.

## Napomena orkestratora (M3 scrutiny 2. prolaz)
Rute `/dev/sentry-test` i `/dev/tema` postoje u produkcijskom buildu — potvrditi da su blokirane u produkciji (404) i dodati test.
