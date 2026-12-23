# F184: CI retry timeout + landing specovi u REQUIRED_SPECS (M8 scr. FU-4)

**Milestone:** M8
**Estimated worker time:** 15 minutes
**Depends on:** F183
**Tag:** [CLARIFIED-AUTO] (M8 scrutiny pass 1, FU-4; nasljeđuje clarification roditeljskih feature-a)

## Assertion IDs covered
- AS-020

## Scope (iz milestones/M8-scrutiny.md)
**FU-4 (major, CI / F179): make the Playwright install retry effective.** Set step `timeout-minutes` above `max_attempts × timeout_minutes` (e.g. 22), or lower the per-attempt timeout to about 5, in both verify and e2e jobs. Add the landing specs (AS-001/003/004/023, AS-005, AS-006, AS-007, AS-008, AS-010, AS-017, AS-020, AS-022) to `REQUIRED_SPECS` in scripts/check-e2e-projects.mjs, so a deleted or renamed spec fails CI.

## Definition of done
- Sve stavke iz Scope urađene; novi testovi padaju bez popravke (dokaz u handoff-u); live migracije (ako ih ima) = tačno jedan unos po repo fajlu; puni suite + CI zeleni; bez zaostalih test podataka.
