# Handoff: F004 — Supabase klijenti i proxy za sesiju

## Status
COMPLETE

## Assertions covered
AS-036: PASS — tests/unit/AS-036.test.ts (redirect logic, proxy 307 to /prijava, authenticated/public pass-through, cookie copy, env failures). Manual curl on `next start`: /panel/meni, /admin, /osoblje -> 307 /prijava?next=...; / -> 200.

## Files changed
src/lib/supabase/{env,client,server,admin,route-guard,session}.ts
src/proxy.ts
supabase/config.toml
tests/unit/AS-036.test.ts
package.json, package-lock.json (@supabase/supabase-js, @supabase/ssr, server-only, supabase CLI dev, db:types script)

## Commands run
`npm test` (0) — 22 tests pass; coverage lines 95.34%, branches 100%, funcs 91.3%
`npm run lint` (0)
`npm run typecheck` (0)
`npm run build` (0) — "Proxy (Middleware)" registered
`next start -p 3055` + curl on 4 paths (0)

## Decisions made
- Three clients: browser (publishable), server (cookies, `server-only`), admin (secret key, `server-only`, no session persistence).
- Proxy uses `auth.getClaims()` (current @supabase/ssr guide) and copies refreshed cookies onto the redirect response.
- Redirect target `/prijava?next=<original path+query>`; prefix matching on segment boundary (/adminx not protected).
- Missing env throws `Nedostaje env varijabla: <NAME>` (no value).
- Logic split: pure route-guard.ts, session.ts; proxy.ts is a thin wrapper.
- No MCP used (no live schema touched); .env.example already had all needed names, unchanged.
- `db:types` script writes src/lib/supabase/database.types.ts (file not generated yet — no tables exist; the script uses $SUPABASE_PROJECT_REF from the shell env, which Next-style .env loading does not provide).

## Out-of-scope work needed
- /prijava page and role-based checks (F-auth features).
- Sentry reporting of unexpected errors (Sentry not installed yet).
- Role-based access (e.g. staff accessing /admin) — proxy only checks authentication.
- Run `db:types` after first migration (needs env loaded, e.g. `node --env-file=.env`).

## Blockers

## Autonomous decisions
AUTONOMOUS_DECISION: supabase/config.toml minimal (project_id, db major_version 17) rather than `supabase init` output.

## Notes for the next worker
- Next 16: file is src/proxy.ts exporting `proxy`. Tests mock `server-only` with vi.mock.
- Matcher excludes static assets/images.
