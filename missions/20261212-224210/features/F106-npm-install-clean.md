# F106: Čista instalacija paketa i global-error za Sentry

**Milestone:** M1 — Temelj
**Estimated worker time:** 30 minutes
**Depends on:** F006
**Follow-up of:** F006 (handoff: instalacija tražila --legacy-peer-deps; nedostaje global-error.tsx)

## Assertion IDs covered
- AS-169: Build, lint i provjera tipova prolaze bez grešaka.
- AS-167: Greške na serveru i u browseru se bilježe u Sentry.

## Follow-up scope (from F006 handoff)
- `npm ci` i `npm install` (kako ih pokreće Vercel) moraju proći BEZ `--legacy-peer-deps` i bez `.npmrc` zaobilaženja. Uzrok: ESLint 10 vs peer zavisnosti (eslint-config-next / plugini). Riješiti usklađivanjem verzija (npr. ESLint verzija koju eslint-config-next 16.5 zvanično podržava) — provjeriti `npm view eslint-config-next peerDependencies`. Zapisati odluku u handoff i ažurirati verziju u package.json.
- Provjeriti da je `vite` devDependency i dalje potreban/ispravan nakon usklađivanja.
- Dodati `src/app/global-error.tsx` koji šalje React greške u Sentry (`Sentry.captureException`) i prikazuje jednostavnu poruku (srpski, iz messages ako je moguće).
- Obrisati `node_modules` i `package-lock.json` samo ako je neophodno za čistu rezoluciju; lock fajl mora biti regenerisan i commitovan.

## Clarified implementation
Naslijeđeno od F006 (vidi features/F006-sentry-setup.md, sekcija „Clarified implementation“) i F001 (Failure handling: bez --legacy-peer-deps).

## Definition of done
- **Primary success test:** `rm -rf node_modules && npm ci` prolazi bez peer grešaka; zatim `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` prolaze.
- **Failure test:** unit test da global-error poziva Sentry.captureException.
- **Manual verification:** izlaz `npm ci` bez ERESOLVE u handoff-u.
- **Side-effect verification:** postojeći testovi i dalje prolaze; pokrivenost ≥90%.
- **Evidence artifact:** izlaz komandi u handoff-u.
- Prethodno uočen problem (peer konflikt) više se ne javlja.
