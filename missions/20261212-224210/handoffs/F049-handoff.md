# Handoff: F049 — Pozovi konobara i „Želim da platim“

## Status
COMPLETE

## Assertions covered
AS-114: PASS — unit UI + live RPC + Playwright (desktop-chromium, pixel-7): „Pozovi konobara“ upisuje zahtjev kind=waiter za sto, gost vidi „Konobar je pozvan ✓“
AS-115: PASS — „Želim da platim“ nudi Karticom/Kešom, upisuje pay_card/pay_cash, gost vidi potvrdu

## Files changed
supabase/migrations/20261217130000_create_service_request_rpc.sql
src/lib/guest/service.ts
src/components/guest/service-buttons.tsx
src/app/m/[token]/actions.ts
src/app/m/[token]/page.tsx
messages/sr.json
messages/en.json
tests/unit/AS-114-AS-115-service-buttons.test.tsx
tests/unit/AS-114-AS-115-service-requests-live.test.ts
tests/e2e/AS-114-AS-115-guest-service-requests.spec.ts
missions/20261212-224210/handoffs/evidence/F049-service-requests-*.png

## Commands run
Supabase MCP apply_migration create_service_request_rpc (ok)
`npm run typecheck` (0)
`npm run lint` (0)
`npx vitest run tests/unit/AS-114 tests/unit/AS-087` (0; live RPC tests ran)
`npx playwright test tests/e2e/AS-114` (0; desktop-chromium + pixel-7 passed)
`npm test` (0)

## Decisions made
- RPC public.create_service_request(p_table_token, p_device_token, p_kind) SECURITY DEFINER, search_path='', anon EXECUTE, same validation as submit_order (table exists/active, venue trial/active). Anon has no direct access to service_requests (live-tested).
- No 1-minute repeat limit (F093); the RPC is a single insert so F093 can add a check before it. UI shows confirmation text; F093 can add the cooldown state.
- Buttons placed on the guest page under the header (ServiceButtons), independent of cart.
- Migration applied via MCP (live) and committed as file with later timestamp.

## Out-of-scope work needed
- F093: 1-minute repeat limit in create_service_request (index service_requests_device_idx on device_token, kind, created_at already exists) and "Konobar je pozvan ✓" disabled state.

## Blockers

## Autonomous decisions

## Notes for the next worker
Manual check (3 steps, local dev): open /m/<table token>; tap „Pozovi konobara“ -> confirmation; tap „Želim da platim“ -> Karticom/Kešom -> confirmation. Rows appear in service_requests. Screenshot in handoffs/evidence. Playwright needs env from .env.local exported (SUPABASE_SECRET_KEY) or tests skip locally.
