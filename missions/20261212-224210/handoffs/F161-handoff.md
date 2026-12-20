# Handoff: F161 — Testovi koji hvataju stvarne kvarove i strožiji CI dokaz

## Status
COMPLETE

## Assertions covered
AS-087: PASS — stvarni fetchGuestMenu i stranica /m/[token] sa lažnim klijentom: RPC greška daje poruku o učitavanju, ispravan token daje meni i naziv stola; skripta dokaza testova gosta
AS-094: PASS — null iz RPC-a daje „QR kod nije pronađen“ (fetch i stranica), bez prijave greške
AS-108: PASS — prazna korpa ne stiže do baze; živi test: neispravna stavka na bilo kojem mjestu odbija cijelu porudžbinu, ništa se ne upisuje
AS-121: PASS — submitOrderAction stvarno prosljeđuje p_idempotency_key i p_expected_prices, ne šalje cijenu/naziv; padaju kad se te linije uklone (provjereno mutacijom)
AS-172: PASS — živi test istovremenih zahtjeva konobaru (1 red); e2e čeka odgovor servera prije brojanja (prošao lokalno na desktop-chromium)
AS-173: PASS — živi test istovremenog zahtjeva karticom i kešom (4 poziva, 3 kruga) daje tačno jedan red

## Files changed
tests/unit/AS-087-AS-094-fetch-and-page-rpc.test.tsx
tests/unit/AS-108-AS-121-submit-order-action-rpc.test.ts
tests/unit/AS-108-AS-120-AS-172-AS-173-f161-live.test.ts
tests/unit/AS-087-AS-172-AS-173-check-e2e-projects-script.test.ts
tests/e2e/AS-172-AS-173-service-request-cooldown.spec.ts
scripts/check-e2e-projects.mjs
.github/workflows/ci.yml
missions/20261212-224210/handoffs/F161-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 139 files, 949 tests; lines 94.71, branches 90.97, functions 93.85
`npx playwright test tests/e2e/AS-172-AS-173-service-request-cooldown.spec.ts --project=desktop-chromium` (0)
mutacije (vraćeno git checkout): resolveRpcResult error->not_found (2 testa padaju); brisanje p_idempotency_key (1 pada); brisanje p_expected_prices (1 pada)
`node scripts/check-e2e-projects.mjs` nad starim lokalnim izvještajem (1: javlja nedostajući reopen fajl i pale testove)
Supabase MCP execute_sql: brojanje `test-f161%` lokala (0 zaostalih)

## Decisions made
- Obavezni fajlovi gosta su zapisani poimenično u skripti (12 fajlova, reopen traži 6 prošlih testova), ne izvedeni sa diska, da brisanje fajla ne može proći nezapaženo. Svaki obavezni fajl na oba projekta: bar min prošlih, nijedan preskočen ni pao; i bilo koji preskočen/pao test na ta dva projekta ostaje greška kao ranije. Test koji je pao pa prošao na ponovnom pokušaju računa se kao prošao.
- Lažni izvještaji dokazuju pad: test pokreće stvarnu skriptu (child process) nad sintetičkim JSON-om, za svaki fajl i svaki projekat.
- Cooldown e2e: `clickAndWait` čeka POST odgovor server akcije (header next-action) prije brojanja redova.
- CI: artefakt playwright-report sada uključuje i playwright-results.json kad job padne.
- Živi test „nema djelimične porudžbine“ ne mogu mutirati bez izmjene baze; pokriva neispravnu stavku (nedostupna, skrivena, tuđa) na prvom, srednjem i posljednjem mjestu.
- Nova app greška nije otkrivena.

## Out-of-scope work needed
Nema. U živoj bazi postoji 15 starijih `test-*` lokala koji nisu iz F161 (0 `test-f161`).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: lista obaveznih fajlova je hardkodirana; novi guest spec fajl treba dodati u REQUIRED_SPECS u scripts/check-e2e-projects.mjs i u test skripte.

## Notes for the next worker
Fajlovi u repou imaju CRLF (spec, ci.yml); pri skriptnom uređivanju sačuvati krajeve redova. Lokalni e2e prebriše evidence PNG F093 (vraćeno).
