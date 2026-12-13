# Handoff: F012 — Automatski testovi izolacije podataka

## Status
COMPLETE

## Assertions covered
AS-057: PASS — vlasnik A ne čita/mijenja/briše porudžbine B (živa baza, 2 lokala).
AS-058: PASS — vlasnik A ne mijenja/briše/dodaje proizvode i kategorije B; svoje može.
AS-059: PASS — zaposleni A i B (oba smjera) vide samo svoje porudžbine i stolove.
AS-060: PASS — anon (gost) ne čita porudžbine, stavke ni zahtjeve, ni po poznatom id-u ni po device_token-u (nivo tabele; guest RPC u M5).
AS-061: PASS — anon ne mijenja status, ne briše ni ne kreira porudžbinu; status ostaje pending.
AS-062: PASS — anon ne čita nijednu tabelu; zaposleni vidi samo svoj profil; pravi superadmin JWT vidi oba lokala, sve porudžbine i profile i smije mijenjati status lokala (vlasnik ne smije).
AS-081: PASS — zaposleni ne mijenja cijenu/naziv/kategoriju, ne briše ni ne dodaje proizvod; smije samo is_unavailable u svom lokalu.

## Files changed
tests/unit/AS-060-rls-isolation.test.ts
missions/20261212-224210/handoffs/F012-handoff.md

## Commands run
`npx vitest run tests/unit/AS-060-rls-isolation.test.ts` (0) — 10 testova, ~10 s
`npm test` (0) — 15 fajlova, 100 testova
`npm run lint` (0)
`npm run typecheck` (0)

## Decisions made
- Fajl u tests/unit (vitest include pokriva samo tests/unit; nije mijenjana konfiguracija), umjesto tests/integration/rls.test.ts.
- Konsolidovan novi test (2 lokala, vlasnik+zaposleni po lokalu, pravi superadmin sa stvarnim JWT-om); postojeći F010/F011 testovi ostavljeni netaknuti (ne dupliciraju superadmin/guest/obostrani scenarij).
- Svi podaci prefiks `test-`, korisnici se prave admin API-jem, brišu se u afterAll (korisnici pa lokali); testovi se preskaču bez env-a.
- Superadmin test vraća status lokala B na pending nakon provjere.
- MCP nije korišten (nije potreban; samo testovi).

## Out-of-scope work needed
- Guest RPC testovi (meni po tokenu, slanje porudžbine, lista po uređaju 4h) u M5.
- E2E na Vercel preview kad postoji.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Lokacija tests/unit/AS-060-rls-isolation.test.ts radi postojećeg vitest include-a.

## Notes for the next worker
- Ručna provjera (3 koraka): 1) `npx vitest run tests/unit/AS-060-rls-isolation.test.ts`; 2) provjeri da nema zaostalih `test-f012` lokala/korisnika; 3) `npm test` zelen.
- Side-effect: test `side_effect_other_venue_untouched_by_all_attempts` potvrđuje da lokal B ostaje netaknut.
