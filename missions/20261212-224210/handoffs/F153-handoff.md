# Handoff: F153 — Posebna poruka kad se meni ne učita

## Status
COMPLETE

## Assertions covered
AS-087: PASS — RPC error no longer shown as "not found"; valid data still resolves to menu (tests/unit/AS-087-AS-094-guest-load-error.test.tsx)
AS-094: PASS — null RPC result (unknown token) still resolves to not_found

## Files changed
src/lib/guest/resolve.ts
src/lib/guest/fetch.ts
src/app/m/[token]/page.tsx
src/components/guest/load-error.tsx
messages/sr.json
messages/en.json
tests/unit/AS-087-AS-094-guest-load-error.test.tsx

## Commands run
`npm run typecheck` equivalent `npx tsc --noEmit` (0)
`npm run lint` (0)
`npm run build` (0)
`npm test` (0) on third full run: 899 passed, branches 90.56%. The first two runs each had one unrelated UI test fail under load (AS-108 UI, AS-173 service-buttons); both pass alone, and the AS-108 file also passes with my changes stashed.
CI status: pushed commit d7e7c67, CI run 50544680892 completed success, jobs verify and e2e both success.

## Decisions made
- New `error` kind in GuestMenuState; pure `resolveRpcResult(result, report)` in resolve.ts (covered by tests) so fetch.ts stays a thin, still-excluded wrapper and no new coverage exclusions were added.
- fetchGuestMenu wrapped in React cache() (per-request dedupe of generateMetadata + page).
- Sentry report keeps only rpc name in extra; token is not sent.
- Retry is a client component calling router.refresh(); text uses existing loadError plus new GuestMenu.retry key (sr/en).
- No DB change, so no Supabase MCP use.

## Out-of-scope work needed
Flaky UI tests under full-suite coverage load (AS-108 UI test, AS-173 service-buttons test): intermittently cannot find elements. Not touched.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: added "retry" message key to sr.json and en.json since none existed.

## Notes for the next worker
supabase/.temp/ left uncommitted.
