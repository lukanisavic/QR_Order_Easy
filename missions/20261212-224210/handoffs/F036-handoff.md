# Handoff: F036 — Preuzimanje QR koda kao PNG

## Status
COMPLETE

## Assertions covered
AS-088: PASS — unit: klik na "Preuzmi PNG" kreira download link (data:image/png, qr-<naziv>.png); greska preuzimanja prikazuje poruku
AS-089: PASS — unit: PNG iz qrPngDataUrl se dekodira (pngjs + jsQR) u tacnu adresu stola; dva stola daju dvije razlicite adrese

## Files changed
src/lib/qr/qr.ts
src/components/panel/table-qr.tsx
messages/sr.json
messages/en.json
package.json
package-lock.json
tests/unit/AS-088-qr-png.test.tsx
tests/unit/AS-067-category-image-component.test.tsx
tests/unit/AS-072-products-quick-ui.test.tsx

## Commands run
`npx tsc --noEmit` (0)
`npx eslint src tests` (0)
`npx vitest run tests/unit/AS-088-qr-png.test.tsx tests/unit/AS-085-table-qr.test.tsx` (0)
`npx vitest run tests/unit/AS-067 tests/unit/AS-072` (0, 32 passed)
`npm test` (0, 91 files, 596 tests, coverage lines 96%)

## Decisions made
- PNG se crta lokalno (QRCode.toDataURL, 1024 px, margina 4) i preuzima klijentski preko privremenog <a download>; nema servera/baze, pa nema promjene sema/RLS; Supabase MCP nije koristen.
- Devdependencies jsqr, pngjs, @types/pngjs samo za test dekodiranja.
- Uzrok lokalnih padova AS-067/AS-072 (test_AS_069_server_error..., test_AS_072_failure_server_price_error...): trka u testu, ne u bazi. Greska se prikaze unutar React tranzicije dok je dugme jos disabled (pending); drugi klik odmah poslije findBy je izgubljen. Na brzoj CI masini tranzicija stigne zavrsiti, lokalno ne. Popravak: testovi cekaju da dugme bude enabled prije drugog klika. Povecanje waitFor timeouta nije pomoglo (probano i vraceno).

## Out-of-scope work needed
Nema. Rucna provjera: /panel/stolovi, uz svaki sto dugme "Preuzmi PNG" skida qr-<naziv>.png; skeniranjem se otvara /m/<token>.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Preuzimanje je potpuno klijentsko (bez Server Action/RPC iz clarifikacije) jer je QR vec javna adresa i nema podataka za cuvanje; uloga/venue provjera vec vazi za stranicu stolova.

## Notes for the next worker
Lokalni npm test sada prolazi u cjelini (596/596). Alati: nijedan MCP.
CI run 49159965576 na 3762843: verify i e2e success.
