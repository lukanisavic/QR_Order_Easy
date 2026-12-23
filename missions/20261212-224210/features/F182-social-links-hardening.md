# F182: Društvene mreže: normalizacija linkova i pravi e2e (M8 scr. FU-2)

**Milestone:** M8
**Estimated worker time:** 30 minutes
**Depends on:** F181
**Tag:** [CLARIFIED-AUTO] (M8 scrutiny pass 1, FU-2; nasljeđuje clarification roditeljskih feature-a)

## Assertion IDs covered
- AS-017, AS-018, AS-019

## Scope (iz milestones/M8-scrutiny.md)
**FU-2 (major, AS-017/018/019): social links hardening and non-vacuous e2e.** Normalise the Instagram value: accept `@handle`, `handle` or a full URL and always produce `https://instagram.com/<handle>`, rejecting anything else. In `phoneDigits`, strip a leading `00` and reject (or log and hide) numbers not in international form (`+` or `00`). Replace the `if (count() > 0)` guards in tests/e2e/AS-017-social-buttons.spec.ts with hard assertions that each button is visible, has the exact expected href, and has `target=_blank` with `rel` noopener, with the env set for the e2e server in CI. Add unit cases for `@handle`, `00387…` and a local `061…`. Add the three NEXT_PUBLIC_* social env vars to the production env check from FU-1.

## Definition of done
- Sve stavke iz Scope urađene; novi testovi padaju bez popravke (dokaz u handoff-u); live migracije (ako ih ima) = tačno jedan unos po repo fajlu; puni suite + CI zeleni; bez zaostalih test podataka.
