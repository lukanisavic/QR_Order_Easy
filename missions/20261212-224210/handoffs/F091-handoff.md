# Handoff: F091 — Završna provjera objave

## Status
COMPLETE

## Assertions covered
AS-168: PASS — production https://qr-order-easy.vercel.app serves sha 161da383 (= origin/main head after push, auto-deploy on push confirmed); `SMOKE=1 npm run test:smoke` 6 passed (200, 404 not-found, sha == origin/main, no-store, dark translated 404); landing shows "20 € mjesečno"
AS-169: PASS — lint (0), typecheck (0), build (0), `npm test` (0, coverage 95.56% stmts); CI run on 161da38 success
AS-167: PASS (live delivery, event IDs below; Sentry UI confirmation by user pending as agreed) — server probe returned flushed=true; browser probe envelopes got HTTP 200 from Sentry ingest; unauthorised probe returns 404

## Files changed
src/app/api/dev/sentry-probe/route.ts
tests/unit/AS-167-probe.test.ts
README.md
.env.example
.env (gitignored: SENTRY_PROBE_TOKEN added, value not printed)
missions/20261212-224210/handoffs/F091-handoff.md

## Commands run
`vercel env add SENTRY_PROBE_TOKEN production --sensitive` (0)
`git push origin main` (0) -> Vercel auto-deploy, CI success
`curl /api/dev/sentry-probe` without token (404); with token (200)
`SMOKE=1 npm run test:smoke` (0; 6 passed, 3 skipped: live Sentry-read tests need a read token, not available by design)
Playwright script against /dev/sentry-probe (browser event captured, ingest status 200)
Supabase MCP execute_sql: venues=1 (Caffe Bar Demo), auth.users=3
`npm run lint` (0)
`npm run typecheck` (0)
`npm run build` (0)
`npm test` (0)

## Decisions made
- Probe route now returns `eventId` and `flushed` so delivery evidence exists without a Sentry read token.
- Production uses the same Supabase project; demo venue "Caffe Bar Demo" exists (guest page /m/<table token> returns 200 and shows the venue name); seed-demo not rerun, DEMO_* not added to Vercel (not needed at runtime).
- Production env names verified present: NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR, CONTACT_*, RESEND_API_KEY, NEXT_PUBLIC_CONTACT_*, INSTAGRAM, SITE_URL, SENTRY_DSN, Supabase; price live = 20.
- Live DB left clean: 1 venue, 3 accounts; no email sent.

## Out-of-scope work needed
- User to confirm in Sentry UI the events below (tags probe_id=f091-server-1 / f091-browser-1).
- deploy-smoke.yml secrets/variables (PRODUCTION_URL etc.) not set; GITHUB_TOKEN not used for that per instruction.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: Browser event ID taken from the Sentry envelope request in Playwright since the UI does not expose it.

## Notes for the next worker
Production URL: https://qr-order-easy.vercel.app
Sentry event IDs: server 253d4116ee054823932231ae860c338c (probe_id f091-server-1, flushed=true); browser b3c321d546b146789db42f11297087e3 (probe_id f091-browser-1, ingest 200).
Manual 3-step check: open landing (shows 20 € mjesečno) -> open /m/w8s4eL1nd6lYEFd98ti4bp (demo menu) -> call probe with and without token (200 / 404).
