# F139: Sitne M4 popravke (#7) (M4 scrutiny, follow-up #7)

**Milestone:** M9 — Završna provjera i objava
**Estimated worker time:** 45 minutes
**Depends on:** F133
**Follow-up of:** F034 (missions/20261212-224210/milestones/M4-scrutiny.md — izvještaj 1. prolaza u git commitu 2a7fd14 (`git show 2a7fd14:missions/20261212-224210/milestones/M4-scrutiny.md`), follow-up #7; plus 2. prolaz follow-up #4)

## Assertion IDs covered
- AS-088
- AS-038
- AS-182

## Follow-up scope (from M4-scrutiny.md)
Implementirati follow-up #7 iz izvještaja 1. prolaza (git 2a7fd14) i follow-up #4 iz trenutnog `missions/20261212-224210/milestones/M4-scrutiny.md` (2. prolaz) u cjelosti (sekcija sa preporukama i redovi tabele za navedene tvrdnje).

Uključuje: nazivi fajlova koji kvare srpska slova, trka pri brisanju koja daje generičku grešku, zaposleni ne smije moći da isprazni table_id porudžbine, siročad slika pri brisanju iz admin editora, i pozitivna kontrola (vlasnik) u AS-038 e2e za zaposlenog. Link /panel/porudzbine rješava F062.

2. prolaz (#4): zastarjeli broj proizvoda kad svježe čitanje padne + trka između dijaloga; tiho prazan dio PDF-a kad upit stolova padne; loš SITE_URL ruši prikaz QR-a umjesto poruke o grešci; SITE_URL mora biti https u produkciji; provjera formata tokena stola.

## Clarified implementation
Naslijeđeno od F034 (features/F034-*.md, sekcija „Clarified implementation“, i clarifications/F034-clarification.md).

## Definition of done
Naslijeđeno od F034, plus: tvrdnje koje su u M4-scrutiny.md bile FAIL ili „passing with major issues“ sada imaju test ponašanja koji bi pao kada bi ponašanje bilo pokvareno, i taj test prolazi. lint, typecheck, test (≥90%), build prolaze. e2e pokrenut lokalno. GitHub Actions run na HEAD-u zelen za OBA joba.

## Dopuna (orkestrator, 2026-12-14, M4 scrutiny 3. prolaz FU-2, minor/low)
- unique(venue_id, position) na categories (uskladiti sa reorder_categories RPC).
- tables.token: CHECK formata base62 (22 znaka) ili trigger koji forsira default; ne samo dužina.
- Live test: superadmin ne može da promijeni token (AS-086), uz postojeće vlasnik/service-role slučajeve.
- Siroče u Storage pri neuspjeloj zamjeni slike: počistiti ili prijaviti (Sentry), ne progutati.
- AS-182: trka sa DB triggerom mapirati na hasActiveOrders umjesto generičke greške.
- AS-096 decode test odvojiti od sintakse SVG putanje biblioteke qrcode.
