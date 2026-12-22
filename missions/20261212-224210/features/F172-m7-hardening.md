# F172: Sitne M7 popravke i testovi (M7 scr. FU-4)

**Milestone:** M7 — Zaposleni, statistika, podešavanja i čuvanje podataka
**Estimated worker time:** 45 minutes
**Depends on:** F171

## Assertion IDs covered
- AS-141
- AS-144
- AS-146
- AS-151
- AS-158
- AS-159
- AS-184
- AS-186
- AS-187

## Izvor
M7 scrutiny (milestones/M7-scrutiny.md), FU-4. Pročitaj i red(ove) tvrdnji u tabeli Assertions.

## Scope (iz izvještaja)
**FU-4 — M7 test and robustness hardening (minor bundle).** (a) Live test asserting `cron.job` contains `delete-old-orders` with schedule `0 2 * * *` (AS-141). (b) PDF tests assert A4 page size (595.28×841.89) and that `isActive:false` tables are excluded (AS-184). (c) A markPaid test rejects a past date, and a decision on whether pending venue cards should show the trial line (AS-187). (d) AS-151 live test uses varied serve durations across days to prove weighted averaging through the DB, and replaces `if (x.ok)` guards in the AS-151, AS-149 and AS-051 live tests with hard asserts. (e) Fix the AS-158 e2e regex to accept the Serbian singular form "preostao je 21 dan", or pin the clock. Make the AS-159 last-day banner test assert the lastDay text. (f) A render test asserting all four best-seller picker links (AS-186). (g) Revoke staff sessions after an owner password reset (AS-146). Handle or test the case where both the profile insert and the rollback deleteUser fail, so it cannot leave an orphan auth user, and do not rely on the constraint-name string match (AS-144).

## Clarified implementation (naslijeđeno)
Vidi handoffe F063–F104 za ovaj dio, F067-handoff (dnevne tabele, stats_counted_at), clarifications/FUNKCIONALNE-ODLUKE.md. Migracije samo nove, primijeniti uživo kroz MCP i provjeriti.

## Definition of done
- Testovi sa ID-jevima tvrdnji u imenu; uklanjanje popravke mora oboriti test (dokaži privremenim vraćanjem).
- Pun npm test (grane ≥90%), tsc, eslint, CI verify i e2e zeleni; bez zaostalih test podataka u živoj bazi.

## Napomene orkestratora
- (c) pending kartice: prikaži red probe samo ako lokal ima trial_ends_at i status trial (ostavi kako je F104 uradio), samo dodaj test.
- (g) Odjava zaposlenog posle nove lozinke: koristi Supabase admin API za odjavu svih sesija tog korisnika (provjeri trenutno ime metode u dokumentaciji/SDK verziji u repou); live test da stara sesija više ne radi.
- Popravi i nestabilni `tests/unit/AS-155-venue-settings-ui.test.tsx` (pada u punom puštanju, prolazi sam) ako nije već popravljen; ukloni tu stavku iz F168 u handoffu ako je urađeno.
