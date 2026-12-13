# F126: Atomski i pravedan throttle prijave/registracije (M2 scrutiny 3. prolaz, FU-2)

**Milestone:** M9 — Završna provjera i objava
**Estimated worker time:** 45 minutes
**Depends on:** F124
**Follow-up of:** F123 (missions/20261212-224210/milestones/M2-scrutiny.md — treći prolaz, FU-2)

## Assertion IDs covered
- AS-032
- AS-024

## Follow-up scope (from M2-scrutiny.md, 3. prolaz)
Implementirati FU-2 iz `missions/20261212-224210/milestones/M2-scrutiny.md` u cjelosti: provjera i bilježenje pokušaja u jednom koraku (jedna DB funkcija); IPv6 grupisati po /64 i preferirati `x-vercel-forwarded-for`; brojač po nalogu ne smije blokirati čist IP; registracija broji pokušaje tek nakon validne forme; živi testovi za limite po IP-u i po nalogu, istek prozora, opseg resetovanja, prava pristupa i test istovremenih zahtjeva. Riješiti i minor nalaze (indeks za čišćenje starih redova, username/email isti nalog).

## Clarified implementation
Naslijeđeno od F123 / F015 / F013.

## Definition of done
Naslijeđeno od F123, plus: test istovremenih zahtjeva dokazuje da paralelni pokušaji ne prelaze limit. lint, typecheck, test (≥90%), build prolaze. CI zelen za oba joba.
