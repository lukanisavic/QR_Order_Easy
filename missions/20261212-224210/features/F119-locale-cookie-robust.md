# F119: Robusno pamćenje jezika i dijeljeni kolačić (FU-7)

**Milestone:** M2 — Baza i autentikacija
**Estimated worker time:** 30 minutes
**Depends on:** F113
**Follow-up of:** F019 (missions/20261212-224210/milestones/M2-scrutiny.md, FU-7)

## Assertion IDs covered
- AS-163
- AS-162

## Follow-up scope (from M2-scrutiny.md)
Implementirati tačno preporuke FU-7 iz `missions/20261212-224210/milestones/M2-scrutiny.md` (pročitati sekciju „Recommended follow-up features“ i redove tabele za navedene tvrdnje u cjelosti).

### Odluka orkestratora
Jezik se pamti **po uređaju** (kolačić `NEXT_LOCALE`), ne po korisniku — tako kaže F019 clarification; nova tvrdnja nije potrebna. U F040 spec dodati napomenu da gostov meni ignoriše `NEXT_LOCALE` (AS-116/117) — to radi orkestrator.

## Clarified implementation
Naslijeđeno od F019 (features/F019-*.md, sekcija „Clarified implementation“, i clarifications/F019-clarification.md).

## Definition of done
Naslijeđeno od F019, plus: tvrdnje koje su u M2-scrutiny.md bile FAIL/fragilne sada imaju test koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. Nakon F113: GitHub Actions run na novom HEAD-u je zelen (oba joba).

## Dodatno — revizija ranijih handoff-ova (orkestrator)
- (F018 handoff) Root layout nema globalni Toaster. Montirati ga jednom u root layoutu (sonner, tema iz F109), jer FU-7 traži toast kad setLocale ne uspije.
