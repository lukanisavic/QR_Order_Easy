# F140: Upload slike radi u Safariju/iPhoneu (M4 scrutiny 2. prolaz, follow-up #1)

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 45 minutes
**Depends on:** F138
**Follow-up of:** F030 (missions/20261212-224210/milestones/M4-scrutiny.md — izvještaj 2. prolaza, follow-up #1)

## Assertion IDs covered
- AS-067
- AS-069

## Follow-up scope (from M4-scrutiny.md, 2. prolaz)
Implementirati follow-up #1 iz `missions/20261212-224210/milestones/M4-scrutiny.md` (sekcija „Recommended follow-up features“ i redovi tabele za navedene tvrdnje) u cjelosti.

Orkestrator provjerio (2026-12-14): Safari/WebKit ne enkodira WebP iz canvasa — vraća PNG. Izvori: https://caniuse.com/mdn-api_htmlcanvaselement_toblob_type_parameter_webp , https://bugs.webkit.org/show_bug.cgi?id=226950 . Rješenje: provjeriti stvarni tip bloba; ako nije WebP → JPEG (0.85/0.7/0.55); ako je original već dozvoljenog tipa i ≤5 MB a kompresija ne uspije, poslati original. Ekstenzija putanje = stvarni tip. Brisanje objekta ako confirm padne. Dodati webkit Playwright projekat (Desktop Safari + iPhone) bar za AS-067 e2e; ako WebKit ne može da se instalira u CI, dokumentovati i pokrenuti lokalno. e2e dohvata URL velike slike (200 + image content-type).

## Clarified implementation
Naslijeđeno od F030 (features/F030-*.md, sekcija „Clarified implementation“, i clarifications/F030-clarification.md).

## Definition of done
Naslijeđeno od F030, plus: tvrdnje koje su u M4-scrutiny.md (2. prolaz) bile FAIL sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba.
