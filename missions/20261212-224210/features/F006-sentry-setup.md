# F006: Praćenje grešaka (Sentry)

**Milestone:** M1 — Temelj
**Estimated worker time:** 15 minutes
**Depends on:** F001

## Assertion IDs covered
- AS-167: Greške na serveru i u browseru se bilježe u Sentry.

## Draft scope
- @sentry/nextjs za server i browser
- DSN iz .env, isključeno kada DSN nije postavljen
- Probna ruta koja baca grešku (samo u razvoju)

## Files (approximate)
sentry.*.config.ts, src/instrumentation.ts, next.config.ts

## Notes for clarification
- MCP at run: none
