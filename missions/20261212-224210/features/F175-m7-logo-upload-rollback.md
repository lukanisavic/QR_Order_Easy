# F175: Ne brisati logo koji je server možda već sačuvao (M7 scr.2 FU-6)

**Milestone:** M7
**Estimated worker time:** 30 minutes
**Depends on:** F174
**Tag:** [CLARIFIED-AUTO] (M7 scrutiny pass 2, FU-6; nasljeđuje clarification roditeljskih feature-a)

## Assertion IDs covered
- AS-156

## Scope (iz milestones/M7-scrutiny.md, FU-6)
**FU-6: Do not delete a logo the server may already have saved (AS-156).**
- In `uploadLogoDirect` (`src/lib/venue/logo-client.ts`), remove the uploaded object only when the server returned an explicit rejection (`res.ok === false` from a completed call), not when `confirm` threw.
- If the call threw, re-read `venues.logo_url`. If it equals the new path, treat the upload as success; otherwise clean up.
- On the server, make sure nothing after `setLogoUrl` succeeds can turn the result into "generic".
- Add a unit test where `confirm` rejects after the server-side write and the file is not removed. Add a test that the post-save path keeps the DB URL and the file consistent.


## Definition of done
- Sve stavke iz Scope urađene, testovi sa ID-jevima tvrdnji, dokaz da novi testovi padaju bez popravke, live migracije = tačno jedan unos po repo fajlu, puni suite + CI zeleni, bez zaostalih test podataka.
