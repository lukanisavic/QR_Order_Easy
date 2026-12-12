# F081: Kontakt forma i čuvanje poruka

**Milestone:** M8 — Landing stranica
**Estimated worker time:** 30 minutes
**Depends on:** F074, F011

## Assertion IDs covered
- AS-013: Popunjena kontakt forma se šalje i korisniku se prikazuje poruka potvrde.
- AS-014: Kontakt forma sa praznim obaveznim poljem se ne šalje i prikazuje poruku greške uz to polje.
- AS-016: Poslata kontakt poruka se čuva u bazi i vidljiva je superadminu čak i kada slanje emaila ne uspije.

## Draft scope
- Polja: ime, email ili telefon, poruka (zod)
- Poruka se upisuje u bazu (tabela kontakt poruka)
- Potvrda korisniku

## Files (approximate)
src/components/landing/contact-form.tsx, src/app/(marketing)/actions.ts, supabase/migrations/*_contact.sql

## Notes for clarification
- MCP at run: Supabase MCP (šema, RLS, migracije)
