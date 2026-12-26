# Standing rules for workers and validators

**Live data**
- The live database holds the user's real venue "Caffe Bar Demo" (13 categories, 46 products, 6 tables, 2 orders, 6 requests) and 3 accounts. Never change or delete any of it. The user may add more themselves.
- Do not run the demo seed, the demo account login tests, `scripts/check-prerender-warnings.mjs` or e2e against the live database. The live demo check is `AS-164-demo-venue-live -t "demo lokal postoji"`.
- Only delete test rows and files that your own run created, by id. Record live counts (including storage files) before and after.
- No live migration unless the feature spec says so.

**Repo**
- The repo is public. Never edit, commit or delete `dizajn izmjene.docx` or `supabase/.temp/`. Stage files by name, never `git add -A`.
- Check CI only through the public GitHub REST API without a token (60 requests per hour). Never look for a GitHub token or other stored credentials.
- If a permission is denied, do not work around it; report it in the handoff.
- Stop only processes you started, by their id.
- Do not weaken existing assertions. Do not rerun a check just to get a pass; record every result.

**Speed**
- Keep commands quick without dropping any test or check. Run independent parts at the same time in one tool call: lint, typecheck, offline unit tests (`--fileParallelism --maxWorkers=2`; 3 workers next to the live run caused network timeouts in F225) and live unit tests (serial, one process). Then merge the reports for coverage. Working commands: `handoffs/F222-handoff.md` and `handoffs/F209-handoff.md`, "Commands run".
- A script you write to check or measure something should finish in about a minute unless a reliable answer needs longer.
- Run timing measurements alone, never next to other heavy work. Do not overload the computer.

**Before exiting (workers)**
- Tests carry assertion IDs in their names. Commit, push to origin main, and confirm CI and Deploy smoke (and Perf when it runs) are green for the code commit. Mission-state commits ahead of origin may be pushed along.
- Handoff per the structured-handoffs skill, every section filled in.
