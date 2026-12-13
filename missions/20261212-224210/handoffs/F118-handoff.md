# Handoff: F118 — Dokaz da promjena lozinke radi (FU-6)

## Status
COMPLETE

## Assertions covered
AS-161: PASS — e2e na pravoj bazi (nova lozinka radi, stara ne, starija sesija ne dolazi do /panel), plus unit testovi za reauth sa emailom iz sesije, 429/mreža -> generic, signOut others, dužina iz registerSchema.

## Files changed
src/lib/auth/change-password.ts
src/app/nalog/actions.ts
tests/unit/AS-161-change-password.test.ts
tests/unit/AS-161-change-password-action.test.ts
tests/e2e/AS-161.spec.ts
missions/20261212-224210/handoffs/F118-handoff.md

## Commands run
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0; one run had a 30s timeout in unrelated live-DB AS-062 test, passed on rerun)
`npx playwright test tests/e2e/AS-161.spec.ts --project=desktop-chromium` (0)

## Decisions made
- After a successful updateUser, action calls signOut({scope:"others"}); failure of that revoke returns "generic" (password already changed).
- Re-auth error is "wrongCurrent" only for invalid_credentials/400/401; 429, 5xx, network -> "generic".
- Older-session check passes because pages use getUser (server-validated), not getClaims; proxy getClaims alone would accept revoked JWT until expiry (noted for future).
- No MCP used (no schema change).

## Out-of-scope work needed
- proxy (session.ts) uses getClaims, so a revoked session's JWT passes the proxy until expiry; pages re-check via getUser so /panel is still protected.

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: revoke-others failure surfaces as generic error rather than silent ok.

## Notes for the next worker
- CI status of the pushed HEAD run 49093121854 on 4e1518e: both jobs success.
