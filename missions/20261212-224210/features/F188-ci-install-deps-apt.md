# F188: CI: install-deps pouzdan (apt update / preskakanje / container) (F124 FU 9)

**Milestone:** M9
**Estimated worker time:** 30 minutes
**Depends on:** F187
**Tag:** [CLARIFIED-AUTO] (follow-up F124 PARTIAL; nasljeđuje F124 i roditeljske clarification-e)

## Assertion IDs covered
- AS-020

## Scope (iz handoffs/F124-handoff.md, Out-of-scope)
9. CI Playwright install issues (cache browsers, apt update before install-deps, container image, retry timeout behaviour) - needs run logs (auth).

## Definition of done
- Uzrok ranijih padova istražen preko javnog steps API-ja i vremena; rješenje (npr. `sudo apt-get update` prije install-deps, ili preskakanje install-deps na cache hit ako su biblioteke prisutne, ili zvanični Playwright container verifikovane verzije); dva uzastopna zelena CI run-a; nijedan test uklonjen.
