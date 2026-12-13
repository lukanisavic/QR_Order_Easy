# Handoff: F134 — Upload slike do 5 MB (limit Server Action tijela)

## Status
COMPLETE

## Assertions covered
AS-067: PASS — e2e uploads ~4.9 MB PNG successfully (failed with "Body exceeded 1 MB limit" without the fix) plus the small PNG
AS-069: PASS — e2e: ~5.1 MB file shows "Slika je veća od 5 MB."; wrong format rejected; DB untouched

## Files changed
next.config.ts
tests/e2e/AS-067.spec.ts
missions/20261212-224210/handoffs/F134-handoff.md

## Commands run
`npx playwright test tests/e2e/AS-067.spec.ts` (0, both projects)
Same e2e with next.config.ts reverted (1, "Body exceeded 1 MB limit") — proves test catches the bug
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0; 650 tests, coverage 94% stmts)
`npm run build` (0)

## Decisions made
- In Next 16.5.1 the key is `experimental.serverActions.bodySizeLimit` (verified in node_modules/next/dist/server/config-shared.d.ts, ExperimentalConfig). Set to "6mb" (just above 5 MB for multipart overhead).
- Server-side 5 MB check (IMAGE_MAX_BYTES) unchanged; client pre-check shows Serbian size message for 5.1 MB.

## Out-of-scope work needed
None.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: used "6mb" limit; 4.9 MB test file is a valid PNG header plus zero padding (server only sniffs magic bytes).

## Notes for the next worker
No Supabase MCP needed (no schema change). CI result recorded in the final report.
