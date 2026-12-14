# F142: Test da tekst koji vlasnik unese stiže u PDF (M4 scrutiny 2. prolaz, follow-up #3)

**Milestone:** M4 — Meni, stolovi i QR (vlasnik)
**Estimated worker time:** 30 minutes
**Depends on:** F141
**Follow-up of:** F037 (missions/20261212-224210/milestones/M4-scrutiny.md — izvještaj 2. prolaza, follow-up #3)

## Assertion IDs covered
- AS-091

## Follow-up scope (from M4-scrutiny.md, 2. prolaz)
Implementirati follow-up #3 iz `missions/20261212-224210/milestones/M4-scrutiny.md` (sekcija „Recommended follow-up features“ i redovi tabele za navedene tvrdnje) u cjelosti.

Test na nivou ekrana (QrPdfExport): unijeti vlastiti tekst kartice, kliknuti preuzimanje, pročitati preuzeti PDF i potvrditi da sadrži uneseni tekst a ne podrazumijevani. Test mora pasti ako se uneseni tekst ne prosljeđuje.

## Clarified implementation
Naslijeđeno od F037 (features/F037-*.md, sekcija „Clarified implementation“, i clarifications/F037-clarification.md).

## Definition of done
Naslijeđeno od F037, plus: tvrdnje koje su u M4-scrutiny.md (2. prolaz) bile FAIL sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba.

## Dodatni uslov (orkestrator, 2026-12-14, iz F144)
CI run za F144 (49332360221) imao je verify job prekinut na koraku `npx playwright install` (mrežni zastoj, ne kod). Zato CI za HEAD ovog zadatka mora pokazati USPJEH za OBA joba, uključujući korake `check-prerender-warnings` i „Mutation proof of RLS“ u verify. Pollati GitHub API najviše jednom u 3 minute (limit 60/h bez tokena — ne iscrpiti ga). Ako je jedini pad ponovo zastoj pri `playwright install`, ponoviti jednom praznim commitom; ako opet zapne, dodati `timeout-minutes` i retry za taj korak u workflow i navesti u handoffu.
