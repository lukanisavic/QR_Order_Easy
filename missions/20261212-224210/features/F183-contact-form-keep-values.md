# F183: Kontakt forma čuva unos poslije greške + pravi submit e2e (M8 scr. FU-3)

**Milestone:** M8
**Estimated worker time:** 30 minutes
**Depends on:** F182
**Tag:** [CLARIFIED-AUTO] (M8 scrutiny pass 1, FU-3; nasljeđuje clarification roditeljskih feature-a)

## Assertion IDs covered
- AS-013, AS-014

## Scope (iz milestones/M8-scrutiny.md)
**FU-3 (major, AS-013/014): contact form keeps user input on error and has a real-submit e2e.** Return the submitted values from `submitContactAction` on validation or throttle errors and use them as `defaultValue` (or controlled inputs), so React 19's automatic form reset does not wipe the form. Optionally return all field errors at once instead of only the first. Add a Playwright e2e that (a) submits with one empty required field and checks the error next to that field while the other fields keep their values, and (b) submits a valid test message and checks the confirmation, then deletes the row through the existing test-data rules. This replaces the mocked `useActionState` evidence.

## Definition of done
- Sve stavke iz Scope urađene; novi testovi padaju bez popravke (dokaz u handoff-u); live migracije (ako ih ima) = tačno jedan unos po repo fajlu; puni suite + CI zeleni; bez zaostalih test podataka.
