# MCP registar za radnike

_Napravljeno: 2026-12-13_ _Izvor: izlaz `claude mcp list` (folder QR_Order_Easy)_

## MCP serveri (radnici smiju koristiti tokom /mission-run)

| Servis | MCP ime (CLI) | Prefiks alata | Radnik koristi | Za šta |
|--------|---------------|---------------|----------------|--------|
| Supabase | supabase | mcp__supabase__* | yes | šema, SQL, migracije (`apply_migration`), provjera RLS-a, generisanje TypeScript tipova, logovi, advisors. Ograničen na projekat QR_Order_Easy (`project_ref` u URL-u), pristup preko tokena iz lokalne Claude konfiguracije. |
| Playwright | playwright | mcp__playwright__* | no | samo UX validator |

Napomena za orkestratora: u glavnoj sesiji postoji i `claude.ai Supabase` konektor (`mcp__claude_ai_Supabase__*`) — koristi ga samo orkestrator; radnici koriste `supabase`.

## Servisi bez MCP-a (SDK / env)

| Servis | Env varijable (samo imena) | SDK / napomene |
|--------|----------------------------|----------------|
| Supabase (aplikacija) | NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, SUPABASE_PROJECT_REF, SUPABASE_ACCESS_TOKEN | `@supabase/supabase-js`, `@supabase/ssr`; CLI `supabase` koristi SUPABASE_ACCESS_TOKEN za `gen types`. **Svi nalozi se prave preko admin API-ja sa `email_confirm: true`; nikad `auth.signUp`** (potvrda emaila je u projektu uključena, a mi ne šaljemo mailove). |
| Vercel | VERCEL_TOKEN | Vercel CLI 69.x globalno instaliran; `vercel ... --token "$VERCEL_TOKEN"`. Root direktorij projekta = ovaj folder. |
| GitHub | — | git remote `origin` = github.com/lukanisavic/QR_Order_Easy, grana `main`; prijava preko Git Credential Manager-a. |
| Resend | RESEND_API_KEY, CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL | `resend`; ključ ima samo „sending access“; bez domena šalje samo na CONTACT_TO_EMAIL. |
| Sentry | NEXT_PUBLIC_SENTRY_DSN | `@sentry/nextjs`; region DE (ingest.de.sentry.io). |
| Podaci platforme | NEXT_PUBLIC_SUBSCRIPTION_PRICE_EUR, NEXT_PUBLIC_CONTACT_EMAIL, NEXT_PUBLIC_CONTACT_PHONE, NEXT_PUBLIC_INSTAGRAM_URL | čitaju se u `src/config/site.ts`; telefon se koristi i za WhatsApp (`wa.me`) i Viber linkove. |
| Superadmin | SUPERADMIN_USERNAME, SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD | samo za `scripts/create-superadmin.ts`; nikad u browser kodu. |

## Napomena iz /mission-run (2026-12-13)
Radnički subagenti u praksi nisu dobili `mcp__supabase__*` alate (F008). Prihvaćen rezervni put: Supabase Management API (`https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_REF/database/query`, `.../types/typescript`) sa `SUPABASE_ACCESS_TOKEN` iz .env (nikad ispisivati). Isti SQL uvijek ide i u `supabase/migrations/`.
