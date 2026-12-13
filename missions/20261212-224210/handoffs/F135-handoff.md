# Handoff: F135 — Ispravna orijentacija QR koda u PDF-u i test teksta kartice

## Status
COMPLETE

## Assertions covered
AS-090: PASS — PDF QR no longer transposed; new test rebuilds module grid from real PDF bytes and compares with QRCode.create(url).modules (fails on old code, verified via stash)
AS-091: PASS — new test decodes text from PDF (ToUnicode map) and proves custom card text appears on every card and the default does not

## Files changed
src/lib/qr/pdf.ts
tests/unit/AS-090-qr-pdf-content.test.tsx
missions/20261212-224210/handoffs/F135-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0) — 100 files, 653 tests, coverage 94.25% stmts
`npm run build` (0)
`npx vitest run tests/unit/AS-090-qr-pdf-content.test.tsx` against old pdf.ts (1, expected failure) and fixed (0)

## Decisions made
- One-line fix: qrMatrix dark(x,y) now calls qr.modules.get(y, x) (BitMatrix.get is row, col).
- No new dependency: PDF inspected with pdf-lib low-level API (decode content stream, parse ToUnicode bfchar map, read filled black squares).
- Grid pitch derived from first/last square positions, since squares are drawn mod+0.2 wide.
- Test asserts the sample QR is asymmetric so a transposed rendering is actually detectable.
- No e2e covers the PDF; none added/changed, so e2e not run locally (CI covers existing e2e).

## Out-of-scope work needed
None from this feature.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: skipped local e2e run because no e2e touches PDF generation; relied on CI e2e job.

## Notes for the next worker
No MCP used. Helper `inspect()` in tests/unit/AS-090-qr-pdf-content.test.tsx extracts text and QR squares from a generated PDF and can be reused.
