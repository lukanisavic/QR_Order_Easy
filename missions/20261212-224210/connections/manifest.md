# Spisak servisa (Connection Manifest)

_Napravljeno: 2026-12-12T22:40:00Z_

| # | Servis | Tip | Šta ja podešavam | Šta mi treba od tebe | Status |
|---|--------|-----|------------------|----------------------|--------|
| 1 | Supabase | mcp + database | Supabase MCP je već povezan (claude.ai konektor, `https://mcp.supabase.com/mcp`); pravim/biram projekat preko MCP-a; isključujem potvrdu emaila; upisujem `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_PROJECT_REF` u .env; provjera | Izbor projekta (besplatni plan dozvoljava 2 aktivna, oba su zauzeta); secret key (`sb_secret_...`) | PASS |
| 2 | GitHub | cli-tool | Postavljam git repozitorij aplikacije, povezujem ga sa tvojim GitHub repozitorijem, prvi push | URL novog praznog GitHub repozitorija | PASS |
| 3 | Vercel | api + cli-tool | Vercel CLI 69.1.0 instaliran globalno (`npm i -g vercel`); upisujem `VERCEL_TOKEN` u .env; provjera tokena; projekat i povezivanje sa GitHub-om radi radnik u F007 | Vercel token (Account Settings → Tokens) | PASS |
| 4 | Resend | api | `resend` paket instalira radnik; upisujem `RESEND_API_KEY`, `CONTACT_TO_EMAIL` u .env; provjera ključa | API key (`re_...`); email na koji stižu kontakt poruke (email Resend naloga) | PASS |
| 5 | Sentry | api | `@sentry/nextjs` instalira radnik; upisujem `NEXT_PUBLIC_SENTRY_DSN` u .env; provjera formata i dostupnosti | DSN Next.js projekta | PASS |
| 6 | Playwright | mcp | `claude mcp add playwright npx @playwright/mcp@latest` | Ništa | PASS |
| 7 | Podaci platforme | config | Upisujem u .env: cijena, telefon (WhatsApp/Viber), Instagram, kontakt email, superadmin korisničko ime/email/lozinka | Cijena u €, broj telefona, Instagram profil, kontakt email, podaci za tvoj superadmin nalog | PASS |

Napomene (provjereno 2026-12-12):
- Supabase MCP: zvanični hostovani server, OAuth — https://supabase.com/blog/claude-connector
- Vercel MCP postoji (`https://mcp.vercel.com`, OAuth) — https://vercel.com/docs/agent-resources/vercel-mcp ; koristimo token + CLI jer radnici rade bez prijave u browseru.
- Sentry MCP postoji (`https://mcp.sentry.dev/mcp`, OAuth) — https://docs.sentry.io/ai/mcp/ ; radnicima nije potreban.
- Resend MCP postoji (`https://mcp.resend.com/mcp`) — https://resend.com/docs/mcp-server ; radnicima nije potreban, dovoljan je API ključ.
- GitHub MCP postoji (`https://api.githubcopilot.com/mcp/`, PAT) — nije potreban; koristimo git.
- Playwright MCP: https://playwright.dev/mcp/clients/claude-code

- Supabase projekat: `QR_Order_Easy` (ref u .env kao SUPABASE_PROJECT_REF), eu-west-1. Potvrda emaila je u projektu uključena (mailer_autoconfirm=false), zato SVI nalozi (registracija vlasnika, zaposleni, superadmin, demo) se prave na serveru preko admin API-ja sa `email_confirm: true`; `supabase.auth.signUp` se ne koristi. Tako se ne šalje nijedan mail.
