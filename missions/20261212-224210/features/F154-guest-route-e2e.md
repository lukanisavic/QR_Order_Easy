# F154: Pravi e2e testovi stranice gosta, i na mobilnom (M5 scr. FU-7)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 45 minutes
**Depends on:** F157
**Follow-up of:** F040, F042, F043 (milestones/M5-scrutiny.md, 1. prolaz)

## Assertion IDs covered
- AS-048: Nakon što superadmin ponovo uključi lokal, meni, stolovi i postojeći štampani QR kodovi rade kao prije.
- AS-066: Vlasnik može promijeniti redosljed kategorija i gost vidi kategorije u tom redosljedu.
- AS-075: Vlasnik može vratiti sakriveni proizvod i on se ponovo prikazuje gostu.
- AS-093: Vlasnik može ponovo aktivirati QR kod i isti štampani kod ponovo radi.
- AS-099: Kategorije se gostu prikazuju kao kartice sa slikom.
- AS-101: Kategorija bez vidljivih proizvoda se ne prikazuje gostu.
- AS-116: Sav tekst interfejsa menija za gosta (npr. „Korpa“, „Poruči“) je na srpskom.
- AS-117: Meni za gosta nema prekidač jezika.

## Problem
Nijedan test ne otvara ponovo stranicu gosta poslije uključivanja lokala, vraćanja proizvoda ili aktivacije QR koda. CI pokreće testove gosta samo u desktop veličini. Detalji i linije koda: milestones/M5-scrutiny.md.

## Rješenje (odluka orkestratora)
- Otvoriti /m/<token> poslije: ponovnog uključivanja lokala, aktivacije QR-a, vraćanja sakrivenog proizvoda, promjene redosljeda kategorija od strane vlasnika.
- Slika kategorije se stvarno učita; kategorija sa svim sakrivenim proizvodima se ne vidi.
- Sa engleskim kolačićem korpa, porudžbine i stranice greške ostaju na srpskom; nema izbora jezika ni u jednom obliku.
- Testove gosta u CI pokretati i na pixel-7.

## Clarified implementation
Naslijeđeno od F040, F042, F043 (clarifications/<ID>-clarification.md) i clarifications/FUNKCIONALNE-ODLUKE.md. Gdje se razlikuju, važi ovaj fajl. Ako se mijenja baza: samo nova migracija sortirana poslije svih postojećih, primijenjena live (Supabase MCP ili rezervni put iz mcp-registry.md).

## Definition of done
- CI e2e pokazuje testove gosta na desktop-chromium i pixel-7, zeleno.
- lint, typecheck, `npm test` zeleni; CI oba joba (verify, e2e) zelena na push-ovanom commitu.

## Dopuna orkestratora (2026-12-19, poslije F149)
- F149 handoff tvrdi da je pixel-7 provjeren u CI — nije: `.github/workflows/ci.yml` pokreće samo desktop-chromium, desktop-safari i iphone (posljednja dva samo AS-067). Ovdje uključiti pixel-7 za testove gosta i potvrditi iz CI-ja da su se stvarno izvršili.
- AS-100 e2e proširiti na lokal sa najmanje DVIJE kategorije: klik na jednu prikazuje samo njene proizvode, proizvodi druge se ne vide. Sada e2e ima samo jednu kategoriju (dvije pokriva samo unit test).
