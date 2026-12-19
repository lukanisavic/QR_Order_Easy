# F151: Pouzdano slanje porudžbine (M5 scr. FU-4)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 45 minutes
**Depends on:** F150
**Follow-up of:** F046, F095 (milestones/M5-scrutiny.md, 1. prolaz)

## Assertion IDs covered
- AS-108: Gost ne može poslati praznu korpu.
- AS-118: Meni ne nudi plaćanje u aplikaciji.
- AS-120: Slanje porudžbine sa proizvodom koji je u međuvremenu postao nedostupan se odbija i gostu se kaže koji proizvod nije dostupan.
- AS-121: Cijene u porudžbini računa server iz baze; izmijenjena cijena poslata sa uređaja gosta se ne prihvata.
- AS-176: Gost ne može postaviti količinu jedne stavke veću od 20.

## Problem
Proizvod obrisan usred slanja može tiho ispasti iz porudžbine; ponovni pokušaj poslije izgubljenog odgovora pravi duplu porudžbinu; isti proizvod u više redova zaobilazi limit od 20; server naplaćuje novu cijenu a da gost nije upozoren. Detalji i linije koda: milestones/M5-scrutiny.md.

## Rješenje (odluka orkestratora)
- Zaključati redove proizvoda tokom provjere ili uporediti broj upisanih stavki i prekinuti.
- Ključ idempotencije po pokušaju slanja: ponavljanje istog zahtjeva vraća istu porudžbinu, samo istom stolu/uređaju.
- Količine istog proizvoda sabrati pri provjeri limita od 20.
- Klijent šalje očekivane cijene; ako se razlikuju, server ne upisuje ništa, gost vidi novu cijenu i potvrđuje ponovo. Server nikad ne koristi klijentsku cijenu kao cijenu stavke.
- NE uvoditi ograničenje broja porudžbina: korisnik je u discovery R1-29 izabrao „bez zaštite, jer osoblje prihvata ručno“.

## Clarified implementation
Naslijeđeno od F046, F095 (clarifications/<ID>-clarification.md) i clarifications/FUNKCIONALNE-ODLUKE.md. Gdje se razlikuju, važi ovaj fajl. Ako se mijenja baza: samo nova migracija sortirana poslije svih postojećih, primijenjena live (Supabase MCP ili rezervni put iz mcp-registry.md).

## Definition of done
- Test za svako pravilo, na živoj bazi gdje se tiče RPC-a, uključujući dva istovremena slanja sa istim ključem.
- lint, typecheck, `npm test` zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.
