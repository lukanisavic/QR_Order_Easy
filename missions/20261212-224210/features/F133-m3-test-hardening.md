# F133: Ojačavanje M3 testova i opoziv tokena (M3 scrutiny 2. prolaz, FU 1–4)

**Milestone:** M9 — Završna provjera i objava
**Estimated worker time:** 45 minutes
**Depends on:** F132
**Follow-up of:** F128/F129/F130/F131 (missions/20261212-224210/milestones/M3-scrutiny.md — drugi prolaz)

## Assertion IDs covered
- AS-048
- AS-037
- AS-038
- AS-046
- AS-169
- AS-040

## Follow-up scope
Implementirati preporuke 1–4 iz drugog prolaza u `missions/20261212-224210/milestones/M3-scrutiny.md` u cjelosti (strožiji AS-048/037/038 e2e sa HTTP statusom i pozitivnim markerima; state machine testiran protiv prave baze i nezavisan fake; prerender skripta čita tijela odgovora i greške; opoziv sesije važi i za stari access token na nivou podataka ili dokumentovan prozor + getUser u middleware-u za zaštićene oblasti). Plus minor: validacija datuma tek poslije provjere superadmina.

## Clarified implementation
Naslijeđeno od F023/F025/F016.

## Definition of done
Svaka navedena slabost ima test koji bi pao kad bi ponašanje bilo pokvareno. lint, typecheck, test (≥90%), build prolaze; CI zelen za oba joba.
