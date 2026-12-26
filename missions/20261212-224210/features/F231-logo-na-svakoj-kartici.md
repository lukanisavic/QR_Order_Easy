# F231: Logo na svakoj kartici PDF-a i sve tri vrste slika (M9 scrutiny 4. prolaz, FU-2)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F230
**Tag:** [CLARIFIED-AUTO] (nasljeđuje F227)

## Assertion IDs covered
- AS-185, AS-067

## Scope
Prvi dio (4. prolaz) fajla `missions/20261212-224210/milestones/M9-scrutiny.md`: nalazi 2 i 3, eksperiment 1 i preporuka FU-2. Samo testovi, osim ako otkriju stvarnu grešku.

## Definition of done
- `pdfImages` vraća položaj i nacrtanu veličinu; svaka kartica na obje strane ima tačno jedan logo unutar svojih ivica (offline i e2e).
- Pravi JPEG logo prolazi do PDF-a.
- Birač slike prihvata tačno JPG, PNG i WebP.
- Pet grešaka iz eksperimenta 1 (PNG i WebP izbačeni iz birača, logo van strane, svi logoi na istom mjestu, JPEG se ne ugrađuje) ponovljeno; svaka obara test; zapisano u handoff.
- Pun npm test, lint, typecheck, CI i Deploy smoke zeleni; živa baza ista kao prije.
