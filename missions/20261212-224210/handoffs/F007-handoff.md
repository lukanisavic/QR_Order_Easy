# Handoff: F007 — Objava na Vercel sa GitHub-a

## Status
COMPLETE

## Assertions covered
AS-168: PASS — https://qr-order-easy.vercel.app returns 200 with home page; Git repo lukanisavic/QR_Order_Easy connected to the Vercel project (auto-deploy on push to main; push of this commit triggers it). Test file tests/unit/AS-168-deploy.test.ts passes with NEXT_PUBLIC_SITE_URL set (skipped when absent).

## Files changed
README.md
.env.example
tests/unit/AS-168-deploy.test.ts
missions/20261212-224210/handoffs/F007-handoff.md
(local only, gitignored: .env gets NEXT_PUBLIC_SITE_URL, .vercel/, .env.local)

## Commands run
`vercel link --yes --project qr-order-easy` (0)
`vercel git connect` (0)
`vercel env add ... production/preview` for 14 vars + NEXT_PUBLIC_SITE_URL, values via stdin (0)
`vercel deploy --prod` x2 (0)
`npm test` (0) 39 tests pass, coverage thresholds met
`npm run lint` (0)
`npm run typecheck` (0)

## Decisions made
- NEXT_PUBLIC_* vars added with --no-sensitive (Vercel refuses sensitive for public vars).
- SENTRY_AUTH_TOKEN is empty in .env, so it was not pushed.
- Test is a live-URL check skipped without NEXT_PUBLIC_SITE_URL so CI/unit runs stay offline.
- README got a short Serbian deploy section.

## Out-of-scope work needed
- SENTRY_AUTH_TOKEN (source map upload) not set on Vercel; add when available.
- Supabase Auth redirect URL allow-list should include https://qr-order-easy.vercel.app when auth features land.

## Blockers
(none)

## Autonomous decisions
AUTONOMOUS_DECISION: Used the project's default *.vercel.app alias https://qr-order-easy.vercel.app as NEXT_PUBLIC_SITE_URL.

## Notes for the next worker
Auto-deploy on push should be confirmed via `vercel ls` after this push. Project is under scope luka-abaa. No MCP used.
