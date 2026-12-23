# Tehničke odluke — QR Order Easy

_Napisano: 2026-12-12. Verzije su provjerene pretragom interneta i komandom `npm view <paket> version` na dan 2026-12-12._

## Stack

- Runtime: Node.js 26 LTS (lokalno instaliran v26.13.0)  <!-- verified against https://nodejs.org/en/about/previous-releases + lokalno `node -v` as of 2026-12-12 -->
- Jezik: TypeScript 6.0.x (ne 7.0 — vidi „izbjegnuto“)  <!-- verified against https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ + `npm view typescript@6` as of 2026-12-12 -->
- Framework: Next.js 16.5.x, App Router, `proxy.ts` umjesto `middleware.ts`  <!-- verified against https://nextjs.org/blog + https://nextjs.org/docs/app/getting-started/proxy + `npm view next version` = 16.5.1 as of 2026-12-12 -->
- React 19.3.x  <!-- verified against `npm view react version` = 19.3.1 as of 2026-12-12 -->
- Baza: Supabase Postgres (jedan projekat — odgovor R2-6), RLS na svim tabelama  <!-- verified against https://supabase.com/docs as of 2026-12-12 -->
- Auth: Supabase Auth, email+lozinka; potvrda emaila ISKLJUČENA (R2-3); prijava korisničkim imenom preko serverske pretrage email-a po korisničkom imenu (Supabase nema ugrađen login korisničkim imenom)  <!-- verified against https://supabase.com/docs/guides/auth/passwords + https://github.com/supabase/supabase/discussions/16619 as of 2026-12-12 -->
- Ključevi: novi Supabase ključevi `sb_publishable_...` (browser) i `sb_secret_...` (samo server); stari `anon`/`service_role` se ne koriste  <!-- verified against https://supabase.com/docs/guides/api/api-keys as of 2026-12-12 -->
- Uživo (realtime): Supabase Realtime (Postgres changes) za porudžbine i pozive  <!-- verified against https://supabase.com/docs/guides/realtime as of 2026-12-12 -->
- Zakazani poslovi: Supabase Cron (pg_cron) za brisanje porudžbina starijih od 7 dana  <!-- verified against https://supabase.com/docs/guides/cron/quickstart as of 2026-12-12 -->
- Skladište slika: Supabase Storage (slike kategorija i logo lokala)
- Stil: Tailwind CSS 4.3.x + shadcn/ui (CLI `shadcn@latest`)  <!-- verified against https://ui.shadcn.com/docs/tailwind-v4 + `npm view tailwindcss version` = 4.3.5, `npm view shadcn version` = 4.24.1 as of 2026-12-12 -->
- Hosting: Vercel, automatska objava sa GitHub main grane; besplatna `*.vercel.app` adresa dok se ne kupi domen (R1-21, R1-22, R1-25)

## Libraries used

- `next` ^16.5.1 — framework (R1: Next.js + Supabase iz opisa).
- `react`, `react-dom` ^19.3.1 — potrebni za Next 16.
- `@supabase/supabase-js` ^2.120.0 — klijent baze, auth, realtime, storage.
- `@supabase/ssr` ^0.12.7 — sesija u kolačićima za App Router (zamjena za ukinute auth-helpers).
- `tailwindcss` ^4.3.5 + `@tailwindcss/postcss` (verzija koju postavi create-next-app) — stil.
- `shadcn` (CLI, `npx shadcn@latest`) — gotove dostupne komponente koje kopiramo u projekat.
- `tw-animate-css` ^1.4.0 — animacije za shadcn na Tailwind 4 (zamjena za tailwindcss-animate).
- `next-intl` ^4.17.2 — prevodi: landing sr/en, paneli sr/en; meni gosta samo srpski (bez prekidača).
- `zod` ^4.6.7 — provjera unosa u formama i server akcijama.
- `react-hook-form` ^7.93.0 — forme.
- `qrcode` ^1.5.4 — generisanje QR koda lokalno (PNG/SVG/data URL), bez plaćenog servisa (opis).
- `pdf-lib` ^1.17.1 + `@pdf-lib/fontkit` — PDF za štampu QR kartica, sa ugrađenim fontom za č/ć/š/ž/đ.
- `motion` ^15.0.2 — animacije landing stranice u kodu (R2-14: sopstvene animacije, ne Lottie).
- `lucide-react` ^1.91.0 — ikonice SAMO u panelima; landing koristi sopstvene SVG ikonice (opis, AS-021).
- `recharts` ^3.11.3 — grafikoni statistike.
- `sonner` ^2.0.8 — obavještenja (toast) u panelima.
- `resend` ^6.44.0 — samo za kontakt formu (poruka stiže nama). Dok nema domena šalje se sa `onboarding@resend.dev` na email naloga Resend-a, što je dovoljno jer je primalac platforma.
- `@sentry/nextjs` ^11.27.0 — praćenje grešaka (R1-24).
- Dev: `typescript` ~6.0.3, `eslint` ^9.39 (ne 10: eslint-plugin-react iz eslint-config-next ga još ne podržava — F106, 2026-12-13) + `eslint-config-next` ^16.5.1, `vitest` ^5.1.2, `@vitest/coverage-v8` ^5.1.2, `@testing-library/react` ^16.3.3, `@playwright/test` ^1.66.0, `supabase` (CLI) ^3.6.0, `tsx` za skripte.

## Libraries explicitly avoided

- `@supabase/auth-helpers-nextjs` — ukinut; zamijenjen sa `@supabase/ssr`.
- Stari Supabase ključevi `anon` / `service_role` (JWT) — zastarijevaju; koristimo publishable/secret.
- TypeScript 7.0 — izašao jul 2026, ali nema compiler API, a alati (Next.js build) ga koriste; ostajemo na 6.0.x dok Next ne potvrdi podršku.
- `middleware.ts` — zastarjelo u Next 16, zamijenjeno sa `proxy.ts`.
- `next lint` — više nije dio Next 16; koristimo `eslint` direktno.
- `tailwindcss-animate` — zamijenjen sa `tw-animate-css` za Tailwind 4.
- `framer-motion` — paket preimenovan u `motion`.
- `lottie-react` / `lottie-web` — korisnik je izabrao sopstvene animacije u kodu (R2-14).
- Spoljni QR API-ji (npr. plaćeni generatori) — opis traži generisanje unutar aplikacije.
- `@react-pdf/renderer` — teži; `pdf-lib` je dovoljan za mrežu kartica.
- Stripe i bilo kakvo plaćanje — nema plaćanja u aplikaciji (opis).
- AI prevod menija (Anthropic/OpenAI/DeepL) — odloženo, meni samo na srpskom (R2-4, R2-5).
- Google Analytics / Vercel Analytics / PostHog — bez praćenja posjeta (R1-19).
- Supabase ugrađeni email za potvrdu naloga — potvrda emaila isključena (R2-3).
- Mailovi za potvrdu naloga i zaboravljenu lozinku — odloženo dok se ne kupi domen (odluka korisnika 2026-12-12). Tada: Resend besplatni plan kao Supabase custom SMTP, kao nove tvrdnje i novi dijelovi plana. Do tada novu lozinku vlasniku postavlja superadmin, a zaposlenom vlasnik.

## File layout

```
QR_Order_Easy/
├── src/
│   ├── app/
│   │   ├── (marketing)/        # landing stranica, kontakt akcija
│   │   ├── (auth)/             # prijava, registracija, na-cekanju
│   │   ├── admin/              # superadmin panel (lokali, poruke, meni lokala)
│   │   ├── panel/              # panel vlasnika (porudzbine, stolovi, kategorije, proizvodi, zaposleni, statistika, podesavanja)
│   │   ├── osoblje/            # panel osoblja (aktivne, stolovi, istorija, proizvodi)
│   │   ├── m/[token]/          # meni za gosta preko QR tokena
│   │   └── iskljucen/          # poruka za isključen lokal
│   ├── components/{ui,landing,panel,staff,guest,admin}/
│   ├── lib/{supabase,auth,orders,stats,qr,format,guest,sound,email,realtime}/
│   ├── i18n/
│   ├── config/site.ts          # cijena, kontakt brojevi, Instagram — jedno mjesto
│   └── proxy.ts
├── messages/{sr,en}.json
├── supabase/{config.toml,migrations/,seed.sql}
├── scripts/{create-superadmin.ts,seed-demo.ts}
├── public/{galerija/,zvuk/,fonts/}
└── tests/{unit/,integration/,e2e/}
```

## External services needed

- **Supabase** — baza, auth, realtime, storage, cron. **MCP postoji**: zvanični hostovani server `https://mcp.supabase.com/mcp` (OAuth); u ovoj sesiji je već dostupan i claude.ai Supabase konektor. Treba: Project URL, publishable key, secret key, project ref.  <!-- verified against https://github.com/supabase-community/mcp-server-supabase + https://supabase.com/blog/claude-connector as of 2026-12-12 -->
- **Vercel** — hosting. MCP nije provjeren u ovoj fazi (provjera u `/mission-connect`); u suprotnom Vercel CLI. Treba: prijava na Vercel nalog i povezivanje GitHub repozitorija.
- **GitHub** — repozitorij za automatsku objavu. Koristi se `gh` CLI. Treba: GitHub nalog.
- **Resend** — samo kontakt forma. MCP nije potvrđen. Treba: API ključ i email adresa na koju stižu poruke.
- **Sentry** — praćenje grešaka. MCP nije potvrđen u ovoj fazi. Treba: DSN (i auth token za source maps, opciono).
- **Playwright** — za UX validator. **MCP postoji**: `claude mcp add playwright npx @playwright/mcp@latest` (verzija 0.0.87).  <!-- verified against https://playwright.dev/mcp/clients/claude-code as of 2026-12-12 -->
- Kontakt podaci platforme (nisu servis, ali trebaju u `/mission-connect`): cijena pretplate u €, broj telefona za WhatsApp/Viber, Instagram profil, email za kontakt, podaci za superadmin nalog.

## How to run the app

```
npm install
npm run dev
```

## How to run tests

```
npm run test
```

## How to run linter

```
npm run lint
```

## How to run type-check

```
npm run typecheck
```

## Conventions

- **Jezik:** sav tekst za korisnike ide kroz `messages/*.json` (nikad direktno u komponentu). Srpski (ijekavica, latinica) je izvor; engleski obavezan za landing i panele; meni gosta je samo na srpskom. Kod, nazivi varijabli i komentari na engleskom; rute na srpskom (`/panel/stolovi`).
- **npm skripte:** `dev` = `next dev`, `build` = `next build`, `lint` = `eslint .`, `typecheck` = `tsc --noEmit`, `test` = `vitest run --coverage`, `test:e2e` = `playwright test`.
- **Baza:** svaka izmjena šeme je nova migracija u `supabase/migrations/` (nikad ručna izmjena u dashboard-u). RLS uključen na svakoj tabeli; svaka tabela lokala ima `venue_id`. Tipovi se generišu (`supabase gen types`) u `src/lib/supabase/database.types.ts`.
- **Sigurnost:** `sb_secret_...` ključ samo u serverskom kodu (`server-only`), nikad u browseru. Cijene i nazivi u porudžbinama se uvijek uzimaju iz baze na serveru. Akcije koje mijenjaju podatke su Server Actions sa zod provjerom i provjerom uloge.
- **Zaposleni:** nalog zaposlenog dobija internu adresu `<korisnicko_ime>@staff.qr-order-easy.invalid` (domen `.invalid` nikad ne prima mail); korisnik nikad ne vidi tu adresu.
- **Novac:** cijene u bazi kao `numeric(10,2)`; prikaz uvijek kroz jednu funkciju formata („3,50 €“).
- **Vrijeme:** u bazi `timestamptz` (UTC); prikaz u zoni `Europe/Podgorica`.
- **Greške:** server akcije vraćaju `{ ok: true, data } | { ok: false, error: <ključ prevoda> }`; neočekivane greške idu u Sentry; korisniku se prikazuje razumljiva poruka na njegovom jeziku.
- **Logovanje:** bez `console.log` u produkcijskom kodu; koristi Sentry.
- **Testovi:** jedinični testovi pored logike u `tests/unit`, testovi RLS-a u `tests/integration` (protiv Supabase projekta, sa test lokalima koji se brišu nakon testa), e2e u `tests/e2e`. Prag pokrivenosti 90% linija.
- **Konfiguracija sajta:** cijena, telefon, Instagram, email — samo u `src/config/site.ts` / `.env`, ne razbacano po komponentama.
- **Commit:** svaki dio (feature) se završava commit-om sa porukom `F<NNN>: <naslov>`.

## Kontakt email: isporuka (F181)
- Pošiljalac `onboarding@resend.dev` isporučuje samo na email vlasnika Resend naloga. Prije objave treba verifikovan domen u Resend/DNS (korisnička radnja) i `CONTACT_FROM_EMAIL` na tom domenu; dodati u spisak za kraj misije.
- Slanje ima timeout 5 s; `not_configured` i `send_failed` idu u Sentry kao poruka sa tagom `area=contact_email` (bez ličnih podataka); pri startu produkcije upozorenje ako fali CONTACT_TO_EMAIL / CONTACT_FROM_EMAIL / RESEND_API_KEY.
- Dokaz: jedno stvarno slanje 2026-12-23, Resend id 01a2a34b-87fa-7b32-8de7-a2046cecf63d, status sent.
