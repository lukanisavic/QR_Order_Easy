# M1 — UX validation report

_Date: 2026-12-13. Validator: UX subagent. Targets: local `npm run dev` (http://localhost:3000) and production https://qr-order-easy.vercel.app._
_Tooling: Playwright 1.66 (Chromium 1259, headless). Script: one landing pass per browser locale (`en-US`, `sr-Latn-ME`) + logged-out navigation to protected paths, run against both targets._
_Evidence directory: `missions/20261212-224210/milestones/M1-ux-evidence/`_

## Result summary

| AS | Result | Evidence | Reproduction |
|---|---|---|---|
| AS-020 | PASS | `M1-ux-evidence/prod-landing-en-US.png`, `M1-ux-evidence/local-landing-en-US.png`, `M1-ux-evidence/prod-trace.json`, `M1-ux-evidence/local-trace.json` | Open `/` in a fresh browser. Observed: body background `rgb(11,11,15)` (`--background: #0b0b0f`), text `rgb(245,245,244)`, `--primary: #f97316` (orange). The primary button "Saznaj više" and the active language pill "Srpski" render orange `rgb(249,115,22)`. Same on local and prod. |
| AS-002 | PASS | `M1-ux-evidence/prod-landing-en-US.png`, `M1-ux-evidence/prod-landing-sr-Latn-ME.png`, `M1-ux-evidence/*-trace.json` | Open `/` with no cookie, browser locale `en-US` (worst case) and again with `sr-Latn-ME`. Both times: `<html lang="sr-Latn">`, visible text "QR Order Easy — uskoro / Saznaj više", "Srpski" pill shown as active. The English browser preference does not switch the default. |
| AS-036 | PASS | `M1-ux-evidence/prod-trace.json`, `M1-ux-evidence/local-trace.json`, `M1-ux-evidence/prod-redirect_admin.png` (+ `_panel`, `_osoblje`, `_panel_stolovi`, `_admin_lokali`) | In a fresh context with no cookies, open `/admin`, `/panel`, `/osoblje`, `/panel/stolovi`, `/admin/lokali`. Each returns `307 -> /prijava?next=<encoded original path>`. The final `/prijava` page is a 404, which is expected because the login page is built in M2 (per the orchestrator instruction). Same on local and prod. |
| AS-168 | PASS | `M1-ux-evidence/prod-api-version.txt`, `M1-ux-evidence/prod-landing-en-US.png` | (1) https://qr-order-easy.vercel.app/ returns 200 from `Server: Vercel` (fra1). (2) `GET /api/version` returns `{"sha":"f10a5707e175459d17b38dc2ab56cad8cf30950c"}`, which matches local `HEAD` and `origin/main` (`f10a570 Mission state: M1 follow-ups complete`). That commit only touches mission state files, so it was deployed automatically by the Vercel Git integration, not by hand. This shows the latest push to main was redeployed. |
| AS-162 | N/A (UX, M1) | — | Panels (superadmin/owner/staff) do not exist until later milestones, and every panel URL currently redirects to a login page that is not built yet. Re-check when the panels ship. |
| AS-165 | N/A (UX) | — | Not behavioural: line coverage threshold from `npm run test` belongs to scrutiny/CI. |
| AS-167 | N/A (UX) | — | Not observable from the UI. Sentry capture of server and browser errors has to be checked in the Sentry dashboard or by scrutiny (there is a `/dev/sentry-test` hook, but checking that an event arrives needs Sentry access). |
| AS-169 | N/A (UX) | — | Not behavioural: build, lint and typecheck results belong to scrutiny/CI. |

**Behavioural totals: 4 PASS, 0 FAIL, 0 INCONCLUSIVE.**

## Observations (not failures for M1)

1. **The default 404 page is not themed or translated.** `/prijava` (and any unknown URL) shows the stock Next.js "404 | This page could not be found." on a white background in English (`prod-redirect_admin.png`). This is fine for M1, since `/prijava` comes in M2. But if no `not-found.tsx` is added, unknown URLs will break the dark/orange look (AS-020) and the Serbian default (AS-002/AS-162) later on. Suggest a localized, dark `not-found` page as a small feature.
2. **`/api/version` is served from the Vercel edge cache** (`X-Vercel-Cache: HIT`, `Age: 225`) even though the route sets `Cache-Control: no-store`. The SHA still matched HEAD this time. However, a cached response could show an old SHA for a short time after a redeploy and make the AS-168 smoke test flaky. Suggest `export const dynamic = "force-dynamic"` on the route, or `CDN-Cache-Control: no-store` / `Vercel-CDN-Cache-Control: no-store`.

## Suggested fixes

- Add `src/app/not-found.tsx`, localized and using the dark theme (see observation 1).
- Make `/api/version` bypass the CDN cache (see observation 2).

## Environment notes

- Local boot: `npm run dev` (Next 16.5.1, Turbopack) was ready in a few seconds, and `GET /` returned 200. The server was stopped after validation.
- No credentials were used. All flows ran as a logged-out visitor.
