# Handoff: F142 — Test da tekst koji vlasnik unese stiže u PDF

## Status
COMPLETE

## Assertions covered
AS-091: PASS — New test `test_AS_091_custom_text_typed_in_ui_reaches_the_pdf_bytes_and_default_is_absent` types "Dobrodošli" in the UI field, clicks download, captures the Blob from `URL.createObjectURL`, inspects actual PDF bytes with the shared `inspectPdf` helper, and asserts the custom text is present while "Skeniraj i poruči" (DEFAULT_CARD_TEXT) is absent.

## Files changed
tests/helpers/pdf-inspect.ts
tests/unit/AS-090-qr-pdf.test.tsx

## Commands run
`npx vitest run --reporter=verbose tests/unit/AS-090-qr-pdf.test.tsx` (0) — 14/14 pass
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 690 passed, 2 flaky failures in AS-092 (pre-existing, pass when run alone)
`git push origin main` (0)
GitHub Actions run 49346428792: e2e=success, verify=success

## Decisions made
- Extracted the PDF text-inspection logic into `tests/helpers/pdf-inspect.ts` (`inspectPdf`) so it is reusable. The function was already inline in `AS-090-qr-pdf-content.test.tsx`; I did not modify that file (no breakage risk). The new UI test imports from the helper.
- Used `capturedBlob!.arrayBuffer()` (non-null assertion) rather than `(capturedBlob as Blob)` to avoid TS2352. The `expect(capturedBlob).not.toBeNull()` just before it makes this safe at runtime.
- The regression proof is structural: the test types a text that differs from `DEFAULT_CARD_TEXT`, so if `qr-pdf-export.tsx` ever passes `DEFAULT_CARD_TEXT` instead of `p.data` to `buildQrPdf`, the `texts.not.toContain("Skeniraj i poruči")` assertion fails immediately.

## Out-of-scope work needed
None — the only scope was adding the UI-to-PDF test for AS-091.

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: Left `tests/unit/AS-090-qr-pdf-content.test.tsx` unchanged (kept its own inline `inspect` function) to avoid unnecessary diffs. The spec said "run the existing text-extraction helper" — interpreted as "use equivalent logic", not "refactor the content test to import".

## Notes for the next worker
- Two tests in `AS-092-qr-deactivate.test.tsx` fail intermittently in the full parallel suite (timing issue with `waitFor` / toast callbacks) but pass when that file runs alone. These are pre-existing flaky failures unrelated to this feature.
- CI run 49346428792 on HEAD `9ec4511` passed both jobs (e2e and verify), including the `check-prerender-warnings` and `Mutation proof of RLS` steps that were previously blocked by a network issue on `playwright install`.
- MCP tools were not needed for this feature (pure test addition, no schema or Supabase changes).
