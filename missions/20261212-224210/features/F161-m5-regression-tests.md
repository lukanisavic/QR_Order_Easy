# F161: Testovi koji hvataju stvarne kvarove i strožiji CI dokaz (M5 scr. FU-12, FU-13)

**Milestone:** M5 — Meni za gosta i slanje porudžbina
**Estimated worker time:** 45 minutes
**Depends on:** F160
**Follow-up of:** F153, F154 (milestones/M5-scrutiny.md, 2. prolaz)

## Assertion IDs covered
- AS-087: Otvaranje adrese iz QR koda prikazuje meni tog lokala i naziv prepoznatog stola.
- AS-094: Adresa sa nepostojećim tokenom prikazuje stranicu „QR kod nije pronađen“.
- AS-108: Gost ne može poslati praznu korpu.
- AS-121: Cijene u porudžbini računa server iz baze; izmijenjena cijena poslata sa uređaja gosta se ne prihvata.
- AS-172: Nakon poziva konobara, gost može ponovo pozvati konobara tek nakon 1 minute; do tada dugme pokazuje da je konobar pozvan.
- AS-173: Nakon zahtjeva za plaćanje, gost može ponovo poslati zahtjev za plaćanje tek nakon 1 minute.

## Problem
Aplikacija radi, ali testovi ne bi primijetili povratak nekih kvarova. Detalji: milestones/M5-scrutiny.md, 2. prolaz, FU-12 i FU-13.

## Clarified implementation (odluka orkestratora)
- fetchGuestMenu i stranica /m/[token]: greška RPC-a daje poruku o učitavanju, nikad „QR kod nije pronađen“.
- submitOrderAction: stvarno prosljeđuje ključ i očekivane cijene u RPC.
- „Nema djelimične porudžbine“: provjeriti SVE stavke, i da se ništa ne upiše kad je jedna neispravna.
- Živi test: istovremeni zahtjev karticom i kešom daje tačno jedan red.
- Cooldown e2e: sačekati odgovor servera prije brojanja redova.
- `scripts/check-e2e-projects.mjs`: tražiti obavezne spec fajlove gosta po nazivu na oba projekta (desktop-chromium i pixel-7), sa bar jednim prošlim testom i bez preskočenih; za guest-route-reopen svih 6 testova. Dokazati lažnim izvještajem da pada kad fajl nedostaje. playwright-results.json priložiti kao artefakt kad job padne.
- Mijenjaju se samo testovi, skripta i CI workflow. Ako test otkrije stvarnu grešku u aplikaciji, prijaviti je u handoffu.

## Definition of done
- Test za svaku navedenu situaciju, sa ID-jem tvrdnje u nazivu; novi testovi padaju na starom kodu.
- lint, typecheck, `npm test` zeleni (grane >= 90%); CI oba joba (verify, e2e) i korak dokaza zeleni na push-ovanom commitu.
- Nema novih zaostalih test podataka u živoj bazi.
