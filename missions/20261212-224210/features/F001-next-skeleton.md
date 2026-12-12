# F001: Kostur Next.js projekta

**Milestone:** M1 — Temelj
**Estimated worker time:** 30 minutes
**Depends on:** none

## Assertion IDs covered
- AS-169: Build, lint i provjera tipova prolaze bez grešaka.

## Draft scope
- create-next-app@latest (Next 16.5, App Router, src/, TypeScript 6, Tailwind 4, ESLint)
- npm skripte: dev, build, lint, typecheck, test, test:e2e
- Početna ruta „hello“ koja se prikazuje

## Files (approximate)
package.json, src/app/layout.tsx, src/app/page.tsx, tsconfig.json, eslint.config.mjs

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F001-clarification.md)

- Pattern: Next.js projekat direktno u korijenu foldera QR_Order_Easy (pored missions/), preko `npx create-next-app@latest` (TypeScript, Tailwind, ESLint, App Router, `src/`, npm). Pošto folder nije prazan: napraviti u privremenom folderu pa prebaciti fajlove bez prepisivanja postojećih.
- Data shape: n/a
- State location: n/a
- API contract: početna ruta `/` prikazuje „QR Order Easy — uskoro“ (privremeno; landing u M8).
- Failure handling: sukobe verzija rješavati prema tech-decisions.md; bez `--legacy-peer-deps`.
- Empty state: n/a
- Validation: `tsconfig` sa `strict: true`.
- Performance budget: nije cilj u ovom dijelu.
- Access control: javno; zaštita dolazi u F004/F016.
- Touches: samo novi fajlovi; `.gitignore` se dopunjava; `missions/`, `.claude/`, `CLAUDE.md`, `README.md` misije, `.env`, `.env.example` ostaju netaknuti.

### Follow-up decisions
- `.gitignore`: dodati `.next/`, `next-env.d.ts`, `.vercel`, `coverage/`, `playwright-report/`, `test-results/` u postojeći fajl.
- `typescript` fiksiran na `~6.0.3` (ne 7.0).
- Zavisnosti sa `^`; `package-lock.json` ide u git.
- `"engines": { "node": ">=24" }` u package.json i `.nvmrc` sa `26`.
- npm skripte: `dev`, `build`, `start`, `lint` (= `eslint .`), `typecheck` (= `tsc --noEmit`), `test` (privremeno `vitest run --passWithNoTests` ili placeholder koji F003 zamjenjuje), `test:e2e`.

## Definition of done

- **Primary success test:** `npm run build` prolazi i `GET /` vraća 200 — pokriva:
  - AS-169: Build, lint i provjera tipova prolaze bez grešaka.
- **Failure test:** `npm run lint` i `npm run typecheck` prolaze bez grešaka.
- **Manual verification:** `npm run dev` → `http://localhost:3000` prikazuje „QR Order Easy — uskoro“.
- **Side-effect verification:** `missions/`, `.claude/`, `CLAUDE.md`, `.env` netaknuti; `git status` ne prikazuje `.env`.
- **Evidence artifact:** izlaz `build`, `lint`, `typecheck` u handoff fajlu.
