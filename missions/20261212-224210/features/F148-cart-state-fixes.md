# F148: Korpa: stara potvrda, svježe cijene, obrisan proizvod (M5 scr. FU-1)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 45 minutes
**Depends on:** F147
**Follow-up of:** F044, F046, F047 (milestones/M5-scrutiny.md, 1. prolaz)

## Assertion IDs covered
- AS-106: Korpa prikazuje stavke, količine, napomene i ukupnu cijenu.
- AS-107: Sadržaj korpe ostaje sačuvan nakon osvježavanja stranice.
- AS-109: Nakon slanja porudžbine gost vidi potvrdu, a korpa se prazni.
- AS-110: Nakon slanja gost može dodati nove proizvode i poslati dodatnu porudžbinu za isti sto.
- AS-120: Slanje porudžbine sa proizvodom koji je u međuvremenu postao nedostupan se odbija i gostu se kaže koji proizvod nije dostupan.

## Problem
AS-110: poslije slanja i zatvaranja dugmetom „Zatvori“, dodavanje proizvoda i otvaranje korpe prikazuje staru potvrdu „Porudžbina je poslata“ bez dugmeta za slanje. AS-106: ukupna cijena koristi cijenu iz trenutka dodavanja, i poslije reload-a. AS-120: proizvod obrisan dok je u korpi se odbija, ali gostu se ne kaže koji, a osvježavanje ga ne uklanja. Detalji i linije koda: milestones/M5-scrutiny.md.

## Rješenje (odluka orkestratora)
- Potvrda se briše kad se korpa zatvori na bilo koji način i kad se doda stavka.
- Pri učitavanju i svakoj promjeni `products` osvježiti naziv, cijenu i dostupnost stavki iz trenutnog menija; nestale/nedostupne označiti i dozvoliti uklanjanje.
- Za obrisan proizvod RPC vraća product_id (nova migracija, sortirana poslije postojećih); klijent ga imenuje iz korpe.
- Poslije uspjeha ukloniti samo ono što je poslato (stavke dodate tokom slanja ostaju).
- Sinhronizacija tabova preko `storage` događaja; sačuvane količine preko 20 svesti na 20.
- Razlika u cijeni u trenutku slanja rješava se u F151, ne ovdje.

## Clarified implementation
Naslijeđeno od F044, F046, F047 (clarifications/<ID>-clarification.md) i clarifications/FUNKCIONALNE-ODLUKE.md. Gdje se razlikuju, važi ovaj fajl. Ako se mijenja baza: samo nova migracija sortirana poslije svih postojećih, primijenjena live (Supabase MCP ili rezervni put iz mcp-registry.md).

## Definition of done
- Testovi: zatvaranje preko `cart-close` pa nova porudžbina; promjena cijene + reload; proizvod obrisan dok je u korpi (živi RPC + UI); stavka dodata tokom slanja.
- Playwright: dvije uzastopne porudžbine sa zatvaranjem preko „Zatvori“.
- lint, typecheck, `npm test` zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.
