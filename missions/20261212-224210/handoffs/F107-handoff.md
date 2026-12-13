# Handoff: F107 — Popravka proxy filtera i no-cache zaglavlja

## Status
COMPLETE

## Assertions covered
AS-036: PASS — new tests compile the real matcher (unstable_doesMiddlewareMatch), cover fail-closed, headers, Cache-Control, path normalisation.

## Files changed
src/proxy.ts
src/lib/supabase/route-guard.ts
src/lib/supabase/session.ts
tests/unit/AS-036-proxy.test.ts

## Commands run
`npm run lint` (0)
`npx tsc --noEmit` (0)
`npm test` (0) — 44 passed, 2 skipped, lines coverage 95.09%
`npm run build` (0)

## Decisions made
- Matcher dots escaped (`\.`); asset-extension exclusion no longer applies to /admin, /panel, /osoblje paths, so `/panel/x.png` is matched while `/logo.png` is not.
- `setAll` headers are copied to pass-through and redirect responses; redirect has `Cache-Control: private, no-store`.
- getClaims throw or error is fail-closed: protected paths redirect to /prijava (307); public paths pass through.
- Pathname is percent-decoded and slashes/backslashes collapsed, trailing slash trimmed, before isProtectedPath and in the `next` param.
- No MCP used.

## Out-of-scope work needed
Other FU items in M1-scrutiny.md (F108-F111).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: public paths pass through when getClaims fails (only protected paths fail closed), to avoid taking down the whole site on a Supabase outage.

## Notes for the next worker
`/prijava` must validate `next` as a same-origin relative path.
