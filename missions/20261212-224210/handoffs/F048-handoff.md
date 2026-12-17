# Handoff: F048 — Status porudžbine uživo za gosta

## Status
COMPLETE

## Assertions covered
AS-111: PASS — unit (polling mijenja status bez reload-a, pauza na skrivenom tabu) + Playwright desktop-chromium i pixel-7
AS-112: PASS — "Odbijeno" + razlog nakon polla; unit + Playwright

## Files changed
src/components/guest/my-orders.tsx
tests/unit/AS-111-AS-112-my-orders-live.test.tsx
tests/e2e/AS-111-AS-112-guest-order-status-live.spec.ts
missions/20261212-224210/handoffs/evidence/F048-order-rejected-desktop-chromium.png
missions/20261212-224210/handoffs/evidence/F048-order-rejected-pixel-7.png

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (1 — only known flaky AS-092-qr-deactivate failed; 807 passed; F124)
`npx playwright test tests/e2e/AS-111-AS-112` with .env loaded (0, 2 passed)

## Decisions made
- Reviewed the previous worker's uncommitted changes; kept them (correct): silent RPC poll every 3 s via getDeviceOrdersAction, paused when document.hidden, no skeleton flicker, failed silent poll keeps last data.
- No new migration/RLS change: reuses F047 get_device_orders RPC, so anon still cannot read orders directly and other devices' orders are not exposed. No Supabase MCP calls needed.
- Manual scenario (done by Playwright): guest orders, opens "Moje porudžbine" -> "Čeka potvrdu"; staff sets accepted -> "Prihvaćeno" without reload; rejected with reason -> "Odbijeno" + reason.

## Out-of-scope work needed
- Flaky AS-092 unit test (F124).

## Blockers
none

## Autonomous decisions
none

## Notes for the next worker
E2E needs SUPABASE_SECRET_KEY in env (skipped otherwise locally); source .env first.
