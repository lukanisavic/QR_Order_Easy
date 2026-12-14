# M4 — UX validation report

_Date: 2026-12-14. Validator: UX subagent. Target: local `npm run dev` (Next 16.5.1, http://localhost:3000) against the real Supabase project._
_Tooling: Playwright MCP (Chromium). A Node driver (secret key) seeded throwaway fixtures named `test-ux-m4 *` (one approved trial venue "Kafana" with 3 categories + 3 products, a second "Drugi" venue with a `TUDJA-KAT`/`TUDJI-PROIZVOD` pair for isolation, an owner, a staff user, and a throwaway superadmin). After validation every fixture (venues, categories, products, tables, orders, storage objects, profiles, auth users) was deleted; a post-run check confirmed 0 remaining `test-ux-m4` venues and 0 remaining fixture profiles._
_Evidence directory: `missions/20261212-224210/milestones/M4-ux-evidence/`. DB cross-checks were read with the secret key against the specific rows manipulated through the UI._

## Scope

M4 assertions (from plan.md features F027–F039, F099–F101, F134–F144):
AS-038, AS-054, AS-063, AS-064, AS-065, AS-066, AS-067, AS-068, AS-069, AS-070, AS-071, AS-072, AS-073, AS-074, AS-075, AS-076, AS-082, AS-083, AS-084, AS-085, AS-086, AS-088, AS-089, AS-090, AS-091, AS-092, AS-093, AS-095, AS-096, AS-170, AS-181, AS-182, AS-183.

- **AS-170** (gallery images are free for commercial use and the source of each is recorded) is a provenance/licensing invariant, not user-observable behaviour — left to scrutiny. (The image dialog does label the gallery "Besplatne slike za komercijalnu upotrebu (Unsplash)", which is partial but not proof that each source is recorded.)
- **Guest-facing clauses** of AS-066, AS-072, AS-074, AS-075, AS-092, AS-093 require the guest menu route `/m/[token]`, which does not exist yet (built in M5, F040/F088). Those clauses are marked INCONCLUSIVE; the owner-side action and the persisted server state that the guest route will read were both verified.

## Result summary

| AS | Result | Evidence | Reproduction |
|---|---|---|---|
| AS-038 | PASS | `AS-038-staff-redirected-from-stolovi.png` | Logged in as the staff user. Opening `/panel`, `/panel/proizvodi`, `/panel/kategorije`, `/panel/stolovi`, `/panel/zaposleni`, `/panel/statistika`, `/panel/podesavanja` each redirects to `/osoblje`. This re-checks the QR/tables page `/panel/stolovi` which was 404 (not yet built) at M3 — it now exists and correctly redirects staff. |
| AS-054 | PASS | `AS-054-superadmin-adds-category.png` | As superadmin, open `/admin/lokali/<venueId>/meni` ("Meni lokala: test-ux-m4 Kafana"). The Kategorije and Proizvodi sections show add/edit/delete controls for another venue. Added category "SA Superadmin dodao" (appears in both lists), then deleted it ("Kategorija je obrisana."). Add + delete on a venue the superadmin does not own both succeed. |
| AS-063 | PASS | `AS-063-category-created.png` | `/panel/kategorije` → "Dodaj kategoriju" → name "Deserti" → "Sačuvaj". New category appears; persisted (survived a dev-server restart mid-run). |
| AS-064 | PASS | `AS-064-category-renamed.png` | "Izmijeni kategoriju Deserti" → set "Poslastice" → "Sačuvaj" (toast "Naziv je promijenjen."). List shows "Poslastice". |
| AS-065 | PASS | `AS-181-delete-confirm-count.png` | Deleting a category with products ("Topli napici", 2 products) opens a confirmation dialog before deletion; cancelling keeps it, confirming deletes. (Shared dialog with AS-181.) |
| AS-066 | PASS (owner) / INCONCLUSIVE (guest) | `AS-066-reorder-persisted.png` | "Pomjeri kategoriju Poslastice gore" reorders the list (toast "Redosljed je sačuvan."); order persists after reload and in the DB `order by position` (the exact query the guest uses): Topli→Hladni→Poslastice→Hrana. Guest rendering of that order is not reachable until `/m/[token]` exists (M5). |
| AS-067 | PASS | `AS-067-upload-saved.png` | Category image dialog → "Datoteka slike" → upload a valid 200×200 PNG → preview shown → "Sačuvaj sliku" (toast "Slika je sačuvana."). Image stored in Supabase Storage at `venue-images/<venueId>/categories/<catId>-....webp` and rendered on the category. (A deliberately malformed 1×1 PNG was correctly rejected on save as a non-decodable image — expected behaviour.) |
| AS-068 | PASS | `AS-068-gallery-image-set.png` | Image dialog → "Izaberi sliku: Kafa" from the built-in gallery (16 images, labelled "Besplatne slike za komercijalnu upotrebu (Unsplash)"). Category now renders `/galerija/kafa.webp` (800×1200) and the button becomes "Promijeni sliku". |
| AS-069 | PASS | `AS-069-oversize-rejected.png`, `AS-069-bad-format-rejected.png` | Uploading a 5.5 MB PNG is rejected with "Slika je veća od 5 MB."; uploading a `.txt` is rejected with "Dozvoljeni formati su JPG, PNG i WebP." Neither is saved. |
| AS-070 | PASS | `AS-070-product-created.png` | `/panel/proizvodi` → "Dodaj proizvod" → name "UXM4 Topla čokolada", optional description "Sa šlagom", price "3,5", category "Poslastice" → "Sačuvaj". Product appears under Poslastice with description and price "3,50 €". |
| AS-071 | PASS | `AS-071-price-3decimals-rejected.png` | In the product form, price "3,456" and price "0" are both rejected with "Cijena mora biti pozitivan broj sa najviše dvije decimale (npr. 3,50)."; only after a valid "3,5" does the product save. |
| AS-072 | PASS (owner) / INCONCLUSIVE (guest) | `AS-072-price-changed.png` | "Brza izmjena cijene" → "4,2" → "Sačuvaj cijenu" (toast "Cijena je promijenjena."); row shows "4,20 €" and DB `price=4.2`. Guest seeing the new price on next open is not reachable until `/m/[token]` (M5). |
| AS-073 | PASS | `AS-073-product-deleted.png` | "Obriši proizvod …" opens a confirmation ("Trajno obrisati …? Ova radnja se ne može poništiti."); "Da, obriši" removes it (toast "Proizvod je obrisan."). |
| AS-074 | PASS (owner) / INCONCLUSIVE (guest) | `AS-074-product-hidden.png` | "Sakrij proizvod …" marks the product "Sakriven" (toast "Proizvod je sakriven od gostiju."); DB `is_hidden=true`. Guest not seeing it is deferred to M5. |
| AS-075 | PASS (owner) / INCONCLUSIVE (guest) | `AS-075-product-shown.png` | "Prikaži proizvod …" removes the "Sakriven" badge (toast "Proizvod je ponovo vidljiv gostima."). Guest seeing it again is deferred to M5. |
| AS-076 | PASS | `AS-070-product-created.png`, `AS-072-price-changed.png` | Prices render as "2,50 €", "3,50 €", "4,20 €" throughout the panel — the exact "3,50 €" format. |
| AS-082 | PASS | `AS-083-085-tables-tokens.png` | `/panel/stolovi` → "Dodaj jedan sto" creates "Sto 2" (next free number) with its own QR (toast "Sto je dodat."). |
| AS-083 | PASS | `AS-083-085-tables-tokens.png` | "Broj stolova (1–50)" = 3 → "Dodaj stolove" creates Sto 3, Sto 4, Sto 5 (toast "Dodato stolova: 3."), each with a unique QR. |
| AS-084 | PASS | `AS-084-086-rename-token-stable.png` | "Preimenuj Sto 2" → "Terasa" → "Sačuvaj"; the table is now "Terasa". |
| AS-085 | PASS | `AS-083-085-tables-tokens.png` | Each table's QR links to `https://qr-order-easy.vercel.app/m/<token>`; all 5 tokens are distinct 22-char strings (DB `tables.token`): MQ36…, nkVr…, 58lO…, GskL…, 7nlW…. |
| AS-086 | PASS | `AS-084-086-rename-token-stable.png` | After renaming Sto 2→Terasa (and after earlier product-price changes in the same venue), the QR URL/token is unchanged (`nkVrp8N5iHeMRLj7FtQlyX`), confirmed in both UI and DB. |
| AS-088 | PASS | `AS-088-089-sto1-qr.png` | "Preuzmi PNG" on Sto 1 downloads `qr-sto-1.png` (1024×1024 PNG). |
| AS-089 | PASS | `AS-088-089-sto1-qr.png` | Decoding the downloaded PNG (pngjs + jsQR) yields exactly `https://qr-order-easy.vercel.app/m/MQ36OdNyf1B7oNIS3K4eIi` — Sto 1's correct address (matches the token shown in the UI and DB). |
| AS-090 | PASS | `AS-090-tables-default-text.pdf` | "Preuzmi PDF" downloads a 2-page PDF with a card per active table (Sto 1, Terasa, Sto 3, Sto 4, Sto 5). Each card contains the table name, the text "Skeniraj i poruči" and a QR code (QR module squares present: 2238 on page 1, 569 on page 2). Extracted via pdf-lib ToUnicode. |
| AS-091 | PASS | `AS-090-091-tables-custom-text.pdf` | Editing "Tekst na kartici" from the default "Skeniraj i poruči" to "UXM4 Skeniraj i poruci TEST" before download makes every card in the PDF carry the custom text (verified by extracting PDF text). |
| AS-092 | PASS (owner) / INCONCLUSIVE (guest) | `AS-092-qr-deactivated.png` | "Deaktiviraj QR kod za Sto 1" sets status "Neaktivan" (toast "QR kod je deaktiviran."); DB `is_active=false`, token unchanged. Guest opening the address and seeing "not active" is deferred to M5. |
| AS-093 | PASS (owner) / INCONCLUSIVE (guest) | `AS-092-qr-deactivated.png` | "Aktiviraj QR kod za Sto 1" returns status to "Aktivan" (toast "QR kod je aktiviran."); DB `is_active=true` and the token is still `MQ36OdNyf1B7oNIS3K4eIi` (unchanged through the deactivate/reactivate cycle, so the same printed code is reused). Guest re-use of the printed code is deferred to M5. |
| AS-095 | PASS | `AS-095-table-deleted.png` | "Obriši Sto 5" → confirmation → "Da, obriši" removes the table (toast "Sto je obrisan."). |
| AS-096 | PASS | `AS-083-085-tables-tokens.png` | All table QR images are inline `data:image/svg+xml` (generated in-app); the network log has no request to any external QR service (filter qrserver/qrcode/goqr/quickchart/chart.googleapis matched nothing). |
| AS-181 | PASS | `AS-181-delete-confirm-count.png` | Deleting "Topli napici" shows "Kategorija „Topli napici" ima 2 proizvoda. Brisanjem kategorije brišu se i svi njeni proizvodi. Nastaviti?"; after "Da, obriši", DB confirms the category and both its products are gone. |
| AS-182 | PASS | `AS-182-delete-blocked-active-order.png` | With a pending order seeded on Sto 4, "Obriši Sto 4" → "Da, obriši" is refused with "Sto ima aktivne porudžbine — prvo ih završite." and the table remains. |
| AS-183 | PASS | `AS-183-max50-rejected.png` | Entering 99 in "Broj stolova (1–50)" and clicking "Dodaj stolove" is rejected with "Najviše 50 stolova odjednom." and adds nothing; 3 then works. |
| AS-170 | INCONCLUSIVE (scrutiny) | n/a | Not user-observable from the UI. The gallery dialog labels the images "Besplatne slike za komercijalnu upotrebu (Unsplash)", but whether each image is commercially free and whether the source of each is recorded is a licensing/provenance artifact for scrutiny to verify (e.g. a sources manifest). |

**Behavioural totals: 26 PASS fully, 6 PASS (owner-side) with the guest-facing clause INCONCLUSIVE until M5 (AS-066, AS-072, AS-074, AS-075, AS-092, AS-093), 1 INCONCLUSIVE left to scrutiny (AS-170). 0 FAIL.**

## Observations (not failures)

1. **Shared dev DB has concurrent writes.** During the usage-limit pause mid-run, rows I did not create appeared inside my brand-new venue: a table "Sto 1" (created 17:54) and a product "Coca Cola" (18:03). The venue id is random and freshly seeded, so something external wrote into it. It did not affect any result (every verdict was checked against the specific rows I created/edited and their exact tokens/values), but it confirms the M3 note that the Supabase project is shared and sees other activity. Worth isolating the QA/test DB before real users.
2. **Panel language toggle leaked across sessions.** After the dev-server restart the panel loaded in English even though AS-162 expects Serbian by default; the previous session's "English" choice (cookie) persisted. Panel-language assertions are M-section (not M4), so this is only a note for that milestone.
3. **Dev-server memory reap.** The background `npm run dev` task was reaped once by the harness under memory pressure while idle; its child `next dev` kept serving on port 3000, so validation continued. The restart attempt exited because the port was already held. All processes I started were stopped at the end (port 3000 is free).

## Suggested fixes

- None required for M4 behaviour. The only functional gaps are the guest-facing clauses that depend on `/m/[token]` (M5) — re-validate AS-066/072/074/075/092/093 end-to-end once the guest menu exists.
- Consider a dedicated test/QA Supabase project (observation 1) so fixtures are not polluted by concurrent activity.

## Environment notes

- Boot: `npm run dev` was ready in ~1 s. All processes started by this run were terminated; port 3000 is free.
- No credential values appear in this report. The real superadmin password was not used — a throwaway superadmin fixture was created and deleted. All fixture passwords were throwaway and the users were deleted.
