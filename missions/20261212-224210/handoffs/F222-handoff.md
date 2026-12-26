# Handoff: F222 — E2E nasumične lozinke i glasno čišćenje svuda (F208 FU)

## Status
COMPLETE

Kod 9e030c2 je na main i na produkciji (`/api/version` = 9e030c2c234b6f298025541f24ea1937b0307df2). CI (verify + e2e, 167 Playwright testova prošlo, bez flaky) i Deploy smoke za taj SHA: success. Perf (LCP) se za ovaj commit ne pokreće (putanje ga ne diraju).

## Assertions covered
AS-062: PASS — nijedan e2e ni živi test više nema lozinku zapisanu u repou; svako brisanje u `finally` / `afterAll` prijavljuje grešku. Novi skenirajući test pada na starim testovima (provjereno na kopiji HEAD-a) i prolazi na novim.
AS-161: PASS — `AS-161.spec.ts` koristi nasumične staru i novu lozinku; prošao u CI e2e; unit AS-161 testovi prošli lokalno.

## Files changed
src/components/ui/dropdown-menu.tsx
src/components/ui/sheet.tsx
tests/e2e/AS-024.spec.ts
tests/e2e/AS-029.spec.ts
tests/e2e/AS-039.spec.ts
tests/e2e/AS-040.spec.ts
tests/e2e/AS-054.spec.ts
tests/e2e/AS-063.spec.ts
tests/e2e/AS-066.spec.ts
tests/e2e/AS-067.spec.ts
tests/e2e/AS-068.spec.ts
tests/e2e/AS-070.spec.ts
tests/e2e/AS-072.spec.ts
tests/e2e/AS-082.spec.ts
tests/e2e/AS-085.spec.ts
tests/e2e/AS-087-AS-094-AS-097-AS-047-AS-092-AS-116-AS-117-guest-route.spec.ts
tests/e2e/AS-092.spec.ts
tests/e2e/AS-098-guest-branding.spec.ts
tests/e2e/AS-100-AS-079-guest-products.spec.ts
tests/e2e/AS-100-guest-category-focus.spec.ts
tests/e2e/AS-102-AS-103-AS-104-AS-107-guest-cart.spec.ts
tests/e2e/AS-105-AS-106-guest-cart-notes.spec.ts
tests/e2e/AS-106-AS-109-AS-110-AS-120-guest-cart-state.spec.ts
tests/e2e/AS-108-AS-109-AS-120-AS-092-guest-order-submit.spec.ts
tests/e2e/AS-110-AS-113-AS-060-guest-device-orders.spec.ts
tests/e2e/AS-111-AS-112-guest-order-status-live.spec.ts
tests/e2e/AS-111-guest-hung-status-poll.spec.ts
tests/e2e/AS-114-AS-115-guest-service-requests.spec.ts
tests/e2e/AS-119-category-crop-guest.spec.ts
tests/e2e/AS-133-AS-134-staff-service-requests.spec.ts
tests/e2e/AS-135-AS-136-tables-overview.spec.ts
tests/e2e/AS-137-served-history.spec.ts
tests/e2e/AS-140-staff-shell.spec.ts
tests/e2e/AS-155-AS-156-AS-157-guest-venue-settings.spec.ts
tests/e2e/AS-161.spec.ts
tests/e2e/AS-172-AS-173-service-request-cooldown.spec.ts
tests/e2e/AS-182.spec.ts
tests/e2e/AS-198-AS-200-AS-206-owner-groups.spec.ts
tests/helpers/guest-e2e.ts
tests/helpers/loud-cleanup.ts
tests/unit/AS-016-contact-live.test.ts
tests/unit/AS-024-register-owner-live.test.ts
tests/unit/AS-029-rls-venue-status.test.ts
tests/unit/AS-029-venue-access-server.test.ts
tests/unit/AS-030-login-live.test.ts
tests/unit/AS-034-roles-live.test.ts
tests/unit/AS-046-plan-live.test.ts
tests/unit/AS-047-F200-replay-after-disable-live.test.ts
tests/unit/AS-051-admin-venue-stats-live.test.ts
tests/unit/AS-052-admin-global-stats-live.test.ts
tests/unit/AS-055-contact-messages-live.test.ts
tests/unit/AS-057-orders-schema.test.ts
tests/unit/AS-058-menu-schema.test.ts
tests/unit/AS-058-rls-isolation-gaps.test.ts
tests/unit/AS-060-rls-isolation.test.ts
tests/unit/AS-062-AS-161-F222-test-accounts.test.ts
tests/unit/AS-062-schema.test.ts
tests/unit/AS-066-guest-category-tiebreak-live.test.ts
tests/unit/AS-066-reorder-rpc-live.test.ts
tests/unit/AS-067-AS-068-AS-156-category-image-url-live.test.ts
tests/unit/AS-068-storage-venue-live.test.ts
tests/unit/AS-079-AS-080-AS-081-products-live.test.ts
tests/unit/AS-081-AS-198-AS-200-menu-groups-live.test.ts
tests/unit/AS-081-rls-policies.test.ts
tests/unit/AS-086-table-token-immutable-live.test.ts
tests/unit/AS-108-AS-118-AS-120-AS-121-AS-176-submit-order-robustness-live.test.ts
tests/unit/AS-108-AS-120-AS-172-AS-173-f161-live.test.ts
tests/unit/AS-109-AS-120-submit-order-product-id-live.test.ts
tests/unit/AS-113-AS-060-device-orders-live.test.ts
tests/unit/AS-113-AS-130-AS-066-F155-live.test.ts
tests/unit/AS-114-AS-115-service-requests-live.test.ts
tests/unit/AS-120-submit-order-live.test.ts
tests/unit/AS-129-AS-130-accept-reject-live.test.ts
tests/unit/AS-129-F167-parallel-advance-live.test.ts
tests/unit/AS-131-AS-061-AS-130-order-status-live.test.ts
tests/unit/AS-131-AS-132-order-advance-live.test.ts
tests/unit/AS-133-AS-134-service-requests-live.test.ts
tests/unit/AS-138-AS-139-owner-orders-live.test.ts
tests/unit/AS-138-F167-owner-actions-live.test.ts
tests/unit/AS-141-retention-live.test.ts
tests/unit/AS-142-AS-153-daily-stats-live.test.ts
tests/unit/AS-143-AS-144-AS-033-staff-live.test.ts
tests/unit/AS-145-AS-146-AS-147-AS-148-staff-manage-live.test.ts
tests/unit/AS-149-AS-150-AS-152-AS-153-owner-stats-live.test.ts
tests/unit/AS-149-AS-154-orders-received-live.test.ts
tests/unit/AS-150-AS-153-stats-over-1000-rows-live.test.ts
tests/unit/AS-154-owner-home-summary-live.test.ts
tests/unit/AS-155-AS-156-AS-157-venue-settings-live.test.ts
tests/unit/AS-160-expired-trial-keeps-working-live.test.ts
tests/unit/AS-171-device-orders-4h-window-live.test.ts
tests/unit/AS-172-AS-173-service-cooldown-live.test.ts
tests/unit/AS-174-AS-175-order-note-live.test.ts
tests/unit/AS-174-F167-note-trim-live.test.ts
tests/unit/AS-177-AS-178-daily-number-live.test.ts
tests/unit/AS-182-m4-hardening-live.test.ts
tests/unit/AS-182-table-delete-guard.test.ts
tests/unit/AS-187-paid-until-owner-guard-live.test.ts
missions/20261212-224210/handoffs/F222-handoff.md

## Commands run
`npm test` podijeljeno (vitest preko `node node_modules/vitest/vitest.mjs` / `npx vitest`): živi serijski (`--no-file-parallelism`) 57 fajlova prošlo, 1 preskočen, 328 testova prošlo, 2 preskočena (0); offline (`--fileParallelism --maxWorkers=3`) 246 fajlova / 2006 testova (0); `AS-164-demo-venue-live -t "demo lokal postoji"` 1 prošao, 2 preskočena (0); `--merge-reports --coverage` (0): 304 fajla prošla, 1 preskočen, 2335 testova prošlo, 4 preskočena; pokrivenost 96 / 93,07 / 95,14 / 97,04 %
Prvo pokretanje offline dijela preko `npx` nije ni počelo (`The command line is too long`, izlaz 1); ponovljeno preko `node` (0)
`npx tsc --noEmit` (0), `npx eslint .` (0; 10 upozorenja samo iz generisanih `.vitest` izvještaja)
novi test F222 nad testovima iz HEAD-a prije izmjene (1): 2 od 5 pada (lozinke, tiho čišćenje)
`git push origin main` (0): 9e030c2
GitHub javni REST API: CI i Deploy smoke na 9e030c2 success
MCP `execute_sql` (samo čitanje): brojevi i md5 prije i poslije

## Živa baza: prije i poslije (broj i md5 identični)
1 lokal, 3 profila, 3 naloga, 13 kategorija, 46 proizvoda, 6 stolova, 2 porudžbine, 3 stavke, 6 zahtjeva, 0 poruka, 0 fajlova.

## Decisions made
- "Svuda" i "nema fiksne lozinke za naloge na živoj bazi" obuhvata i žive vitest testove, ne samo e2e, jer i oni prave naloge na živoj bazi. Zamijenjene su i lozinke oblika `Pw-${suffix}-Aa1!` (predvidive iz vremena i oznake pokretanja).
- `tests/helpers/loud-cleanup.ts`: `collectCleanup` (e2e, `expect.soft(...).toEqual([])`) i `loudCleanup` (vitest `afterAll`, baca grešku). Jedna greška ne zaustavlja ostala brisanja. `user_not_found` se ne računa kao neuspjeh (test je nalog već uklonio).
- Greške u živim `beforeAll` koracima: `.throwOnError()` na setup upitima i `if (x.error) throw x.error` poslije `createUser`, pa poruka baze zamjenjuje „Cannot read properties of null“. Fajlovi koji su već imali provjeru (`seed`, `must`) nisu mijenjani.
- Izmjene su urađene jednokratnim skriptom nad sintaksnim stablom (van repoa) i ručnim dopunama; tvrdnje u testovima nisu mijenjane ni slabljene.
- `components/ui/sheet.tsx` i `dropdown-menu.tsx` obrisani: pretraga, typecheck i CI build potvrdili da ih niko ne koristi.

## Out-of-scope work needed
- E2E specifikacije (ne živi `beforeAll`) i dalje u pripremi čitaju `.data!` bez provjere greške na više mjesta; kvar mreže tamo i dalje daje „Cannot read properties of null“.
- GitHub upozorava da su `actions/checkout@v4`, `actions/setup-node@v4` i `supabase/setup-cli@v1` na Node 20 (zastarjelo).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: obuhvaćeni su i živi vitest testovi (vidi Decisions made).
AUTONOMOUS_DECISION: e2e nisam pokretao lokalno (pisali bi u produkciju); provjereni su CI e2e poslom na lokalnom steku.
AUTONOMOUS_DECISION: testovi prijave demo naloga nisu pokretani lokalno (zabrana); CI ih vrti na lokalnom steku.

## Notes for the next worker
- Novi e2e ili živi test: lozinka iz `randomPassword()`, brisanje kroz `step(...)`; test `AS-062-AS-161-F222-test-accounts` to provjerava.
- Na Windowsu spisak od ~250 test fajlova ne staje u `npx` komandu; koristiti `node node_modules/vitest/vitest.mjs run ...`.
- Javni GitHub API bez tokena ima limit 60 zahtjeva na sat; provjeravati rijetko.
- MCP alati: execute_sql.
