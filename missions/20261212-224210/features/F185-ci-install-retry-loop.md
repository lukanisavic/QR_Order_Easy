# F185: CI — Playwright install retry koji stvarno ponavlja (M8 scr.2 FU-A)

**Milestone:** M8 (izvan tvrdnji; CI pouzdanost)
**Estimated worker time:** 30 minutes
**Depends on:** F184
**Tag:** [CLARIFIED-AUTO] (nasljeđuje F179/F184)

## Assertion IDs covered
- AS-020

## Scope (iz milestones/M8-scrutiny.md)
**FU-A (major, CI, fixes the unfinished part of FU-4): a Playwright install retry that survives a hung apt.** Replace `nick-fields/retry` in the four install steps (verify and e2e, cache hit and cache miss) with a plain `run:` loop built on coreutils `timeout`, so a hang is really killed and retried. For example: `for i in 1 2; do sudo timeout -k 30s 9m npx playwright install-deps chromium webkit && break; echo "attempt $i failed"; sleep 15; done`, ending with a non-zero exit if both attempts fail. Alternatively, run apt with `-o Acquire::Retries=3 -o Acquire::http::Timeout=30` so it cannot hang on a mirror. Keep the step `timeout-minutes` above the sum of both attempts. In the `verify` job, install only Chromium deps (webkit is not needed for check-prerender-warnings). Done when a CI run log shows the per-attempt timeout firing and a second attempt starting. It can be forced once on a throwaway branch with a short timeout such as `timeout 1s`, then reverted. Alternatively the orchestrator can accept two consecutive green runs plus a code review of the loop.


## Definition of done
- Workflow bez nick-fields/retry za install korake; CI log (ili javni steps API) pokazuje da timeout okida i da drugi pokušaj kreće (namjerno izazvan kratkim timeout-om na privremenoj grani ili dokumentovan test skripte petlje lokalno), pa vraćeno na normalne vrijednosti; dva zelena CI run-a na main; nijedan test nije uklonjen.
