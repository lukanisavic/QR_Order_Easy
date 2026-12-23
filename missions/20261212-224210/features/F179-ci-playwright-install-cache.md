# F179: CI — e2e ne smije visiti na `playwright install` (infra)

**Milestone:** M8
**Estimated worker time:** 30 minutes
**Depends on:** F078
**Tag:** [CLARIFIED-AUTO] (nasljeđuje F001/F004 CI clarification)

## Assertion IDs covered
- AS-020 (e2e na mobilnim i desktop projektima mora pouzdano da radi u CI)

## Problem
CI `e2e` job je tri puta zaredom (F177, F077, F078) visio do 30-min timeout-a u koraku `npx playwright install --with-deps chromium webkit` (.github/workflows, linije ~45 i ~75). Svaki put je potreban ručni retrigger, gubi se ~30 min po feature-u.

## Odluka orkestratora (AUTONOMNA)
Pouzdana instalacija: keširati `~/.cache/ms-playwright` sa ključem po tačnoj verziji `@playwright/test` iz package-lock; pri pogotku keša pokretati samo `npx playwright install-deps chromium webkit` (sistemske biblioteke), pri promašaju puni install. Dodati `timeout-minutes` na sam korak instalacije (npr. 10) i jedan automatski retry tog koraka. Alternativa koju worker smije izabrati ako je pouzdanija: zvanični `mcr.microsoft.com/playwright:v<verzija>` container za e2e job (verzija mora tačno odgovarati @playwright/test, verifikovati web pretragom). Ne mijenjati koje testove CI pokreće.

## Definition of done
- Workflow izmijenjen; dva uzastopna CI run-a zelena (drugi pokazuje pogodak keša ili container), trajanje instalacije zapisano u handoff; nijedan test nije uklonjen ni preskočen.
