# F002: shadcn/ui i narandžasto-tamna tema

**Milestone:** M1 — Temelj
**Estimated worker time:** 30 minutes
**Depends on:** F001

## Assertion IDs covered
- AS-020: Landing stranica koristi tamnu temu sa narandžastom kao glavnom bojom.

## Draft scope
- shadcn@latest init, tw-animate-css
- CSS varijable teme: tamna pozadina, narandžasta glavna boja
- Osnovne komponente: button, input, card, dialog, dropdown, toast (sonner)

## Files (approximate)
components.json, src/app/globals.css, src/components/ui/*

## Notes for clarification
- MCP at run: none

---

## Clarified implementation (from clarifications/F002-clarification.md)

- Pattern: `npx shadcn@latest init`, zatim `npx shadcn@latest add` za potrebne komponente.
- Data shape: boje kao CSS varijable (`--background`, `--foreground`, `--primary`, `--primary-foreground`, `--card`, `--muted`, `--border`, `--ring`…) u `src/app/globals.css`.
- State location: dvije teme u jednom `globals.css`: `.theme-dark` (landing + paneli: pozadina ~#0B0B0F, primarna #F97316) i `.theme-guest` (svijetla, za meni gosta; `--primary` se na stranici menija prepisuje bojom lokala iz baze).
- API contract: komponente u `src/components/ui/*`: button, input, label, card, dialog, dropdown-menu, sonner, badge, skeleton, sheet.
- Failure handling: n/a
- Empty state: n/a
- Validation: tamni tekst (`--primary-foreground`) na narandžastim dugmadima.
- Performance budget: samo komponente koje se koriste; bez teških biblioteka.
- Access control: n/a
- Touches: `globals.css`, `components.json`, `src/components/ui/*`, `src/lib/utils.ts`, root layout (font).

### Follow-up decisions
- Font: Inter ili Geist preko `next/font` sa podskupovima latin-ext i cyrillic.
- Radius ~12px (`--radius: 0.75rem`), mekane sjenke.
- Animacije: `tw-animate-css` (ne `tailwindcss-animate`).
- Probna stranica `/dev/tema` sa svim komponentama u obje teme; u produkciji vraća 404 (`notFound()` kada `NODE_ENV === 'production'`).

## Definition of done

- **Primary success test:** unit test (Vitest + Testing Library) da se komponente renderuju i da dugme koristi klasu primarne boje — pokriva:
  - AS-020: Landing stranica koristi tamnu temu sa narandžastom kao glavnom bojom (osnova teme).
- **Failure test:** `lint`, `typecheck`, `build` prolaze.
- **Manual verification:** `/dev/tema` u razvoju: tamna pozadina, narandžasta dugmad; sekcija `.theme-guest` svijetla.
- **Side-effect verification:** `/dev/tema` vraća 404 u produkciji.
- **Evidence artifact:** izlaz testova + screenshot `/dev/tema` u handoff-u.
