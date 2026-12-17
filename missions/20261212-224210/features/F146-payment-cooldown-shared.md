# F146: Zajednički limit od 1 minute za zahtjev za plaćanje (kartica + keš)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 20 minutes
**Depends on:** F093
**Follow-up of:** F093 (orkestrator, 2026-12-17)

## Assertion IDs covered
- AS-173 („Nakon zahtjeva za plaćanje, gost može ponovo poslati zahtjev za plaćanje tek nakon 1 minute.“)

## Problem (orkestrator)
F093 (migracija 20261217150000_service_request_cooldown.sql) primjenjuje limit od 60 s ODVOJENO za `pay_card` i `pay_cash`. Gost zato može poslati „Karticom“ pa odmah „Kešom“ — dva zahtjeva za plaćanje u roku od 1 minute, suprotno AS-173 (zahtjev za plaćanje je jedna vrsta zahtjeva, bez obzira na način).

## Rješenje (odluka orkestratora)
- NOVA migracija (sortira se poslije svih postojećih; ne preimenovati postojeće) koja `create or replace` `public.create_service_request`: limit za plaćanje važi za `pay_card` i `pay_cash` ZAJEDNO (isti sto + uređaj, bilo koji pay_* u posljednjih 60 s → `{ok:false,error:"cooldown",retry_after}`). Poziv konobara ostaje zaseban limit (AS-172). Zadržati sve ostale provjere, advisory lock, SECURITY DEFINER, search_path='', anon EXECUTE. Primijeniti live preko Supabase MCP.
- UI: nakon bilo kojeg zahtjeva za plaćanje OBA dugmeta (Karticom, Kešom) su onemogućena sa odbrojavanjem; stanje u localStorage preživljava reload.
- Ažurirati postojeće testove koji očekuju kartica-pa-keš odmah (F049 e2e/unit, F093 testovi) — sada drugi pay zahtjev u roku od 60 s mora biti odbijen.
- Testovi: live (kartica pa keš odmah → cooldown; poslije 60 s, starenje servisnim ključem → dozvoljeno; konobar nezavisan), unit za UI, Playwright tok (desktop + pixel-7) sa provjerom da server odbija i kad se klijent zaobiđe.

## Clarified implementation
Naslijeđeno od F093 (clarifications/F093-clarification.md) i F049 (clarifications/F049-clarification.md). Gdje se ta pojašnjenja razlikuju od ovog fajla po pitanju „po vrsti“, važi ovaj fajl (tekst AS-173).

## Definition of done
- AS-173 zelen u live testu, unit testu i Playwright toku; AS-172 i AS-114/115 i dalje zeleni.
- CI oba joba (verify, e2e) zelena na push-ovanom commitu.
