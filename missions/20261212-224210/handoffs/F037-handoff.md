# Handoff: F037 — PDF svih QR kodova za štampu

## Status
PARTIAL

## Assertions covered
AS-090: PASS — layout/PDF/UI testovi: samo aktivni stolovi, 4 kartice po A4, naziv + tekst + QR (vektor iz URL-a stola), font sa č ć š ž đ.
AS-091: PASS — polje teksta (podrazumijevano „Skeniraj i poruči“), zod provjera (1-60 znakova), greške u UI.

## Files changed
src/lib/qr/pdf.ts
src/components/panel/qr-pdf-export.tsx
src/components/panel/qr-pdf-section.tsx
src/app/panel/stolovi/page.tsx
public/fonts/NotoSans-Regular.ttf
messages/sr.json
messages/en.json
package.json
package-lock.json
tests/unit/AS-090-qr-pdf.test.tsx
tests/unit/AS-090-qr-pdf-section.test.tsx
tests/unit/AS-034-area-pages.test.tsx
missions/20261212-224210/handoffs/F037-handoff.md

## Commands run
`npm i pdf-lib @pdf-lib/fontkit` (0; pdf-lib 1.17.1, fontkit 1.1.1 per npm view)
`npx tsc --noEmit` (0)
`npx eslint src tests` (0)
`npm test` (see Notes; final result recorded below)

## Decisions made
- PDF se pravi potpuno klijentski (pdf-lib u pregledaču), isto kao PNG u F036; nema nove tabele/RLS promjene, Supabase MCP nije korišten. Podaci (aktivni stolovi + logo_url) čitaju se server komponentom QrPdfSection samo za trenutni lokal (eq venue_id, eq is_active=true); stranica je već u PageGuard.
- QR u PDF-u crta se vektorski (qrcode modules, nivo M, quiet zone 4) umjesto slike.
- Font Noto Sans Regular TTF u public/fonts, učitava se fetch-om pa se ugrađuje (subset) preko fontkit.
- Logo lokala (funkcionalna odluka 12) ubacuje se ako se može preuzeti (PNG/JPG); neuspjeh se tiho preskače.
- Ruta src/app/panel/stolovi/pdf nije kreirana jer nije potrebna (sekcija je na /panel/stolovi).
- AS-034-area-pages test: dodat mock za QrPdfSection (server-only import).

## Out-of-scope work needed
Nema. Ručna provjera: /panel/stolovi, ispod liste polje „Tekst na kartici“, „Preuzmi PDF“ skida qr-kodovi-stolova.pdf.

## Blockers
Čeka potvrdu CI-ja (verify i e2e) na pushed HEAD; ažurirati status u COMPLETE nakon zelenog CI-ja.
SUGGESTED FOLLOWUP: Provjeriti GitHub Actions run za F037 commit; ako su verify i e2e zeleni, nema daljeg posla.

## Autonomous decisions
AUTONOMOUS_DECISION: Klijentsko generisanje umjesto Server Action/RPC jer nema podataka za upis; zod šema se dijeli između forme i generatora.

## Notes for the next worker
Lokalni AS-034-roles-live je jednom istekao (hook 60s) pri opterećenoj mašini, pri ponovnom pokretanju prošao.
