# F230: Prvi gost na hladnom serveru (F228 FU)

**Milestone:** M9
**Estimated worker time:** 45 minutes
**Depends on:** F228
**Tag:** [CLARIFIED-AUTO] [DEFERRED] (nasljeđuje F228)

## Assertion IDs covered
- AS-119

## Scope
SUGGESTED FOLLOWUP iz `missions/20261212-224210/handoffs/F228-handoff.md`: server čeka prvi upit u bazu (izmjereno 1144 i 1257 ms, medijan 71 ms) i HEAD provjeru prve slike (rok 500 ms).

## Definition of done
- Najmanje 8 uzoraka prvog gosta na hladnoj instanci na produkciji, svi zapisani, uz `rpc` i `imageCheck` iz Vercel logova; uzrok sporog prvog upita objašnjen; budžet i usporenje nepromijenjeni.
