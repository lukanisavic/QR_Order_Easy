# Handoff: F121 — Testovi premještanja reda koje zaustavlja samo RLS

## Status
COMPLETE

## Assertions covered
AS-058: PASS — move tests for categories, tables, products (incl. AS-081 suite) now fail unless RLS WITH CHECK blocks; mutation proof green in CI (run 49099062815, verify + e2e success, HEAD a2e29a1)

## Files changed
tests/unit/AS-058-rls-isolation-gaps.test.ts
tests/unit/AS-081-rls-policies.test.ts
scripts/ci-rls-mutation.sh
.github/workflows/ci.yml
missions/20261212-224210/handoffs/F121-handoff.md

## Commands run
`npx vitest run` on the two live suites (0)
`npm run lint` (0)
`npm run typecheck` (0)
`npm test` (0; coverage 97.5% stmt / 95.3% branch / 95.7% func)
CI run 49099062815 on a2e29a1: verify success, e2e success (checked via GitHub API)
No Supabase MCP calls (feature touches tests/CI only; no production DB mutation)

## Decisions made
- Seeded rows with no dependants: an empty category (a.catEmpty), an empty table (a.tblEmpty), and a second product (a.prodMove), so FKs cannot stop the move. Product move uses `update({venue_id: B, category_id: <B category>})`, which satisfies the composite FK.
- Each case asserts error code 42501 and re-reads venue_id (and category_id) via admin.
- Move calls have no `.select()`. Reason: found in CI that PostgREST adds RETURNING, so the SELECT policy rejects the new row even with WITH CHECK (true). That is a defence-in-depth layer that hid the WITH CHECK from the tests.
- Mutation runs only on the CI ephemeral local stack, as a last step of the `verify` job (`scripts/ci-rls-mutation.sh`; refuses non-local DB_URL; restores all policies via trap). Added as a step rather than a third job so the workflow still has exactly two jobs.
- Mutation design per policy: step 1 widens the SELECT policy to `using (true)`, test must still pass (WITH CHECK alone blocks it); step 2 also sets WITH CHECK (true), test must fail; step 3 restore, test must pass.

Mutation results (CI run 49099062815):

| Mutated policy | Test that fails |
|---|---|
| categories_update WITH CHECK (true) | test_AS_058_owner_A_cannot_move_own_empty_category_into_venue_B |
| tables_update WITH CHECK (true) | test_AS_058_owner_A_cannot_move_own_empty_table_into_venue_B |
| products_update WITH CHECK (true) | test_AS_058_owner_A_cannot_move_own_product_into_venue_B_with_B_category |
| products_update WITH CHECK (true) | test_AS_058_owner_A_cannot_modify_or_delete_products_or_categories_of_B (AS-081 suite) |

## Out-of-scope work needed
- FU-2/FU-3/FU-4 from M2-scrutiny.md (other features). If FU-2 changes the select policies, update the `restore` block in scripts/ci-rls-mutation.sh.
- Insert-side tests (categories_insert etc.) are not mutation-checked; not in FU-1.

## Blockers
None.

## Autonomous decisions
AUTONOMOUS_DECISION: Mutation proof lives in the existing verify job (not a new job) and neutralises SELECT policies in step 1, because the scrutiny acceptance ("WITH CHECK (true) alone makes test fail") is not achievable through PostgREST given the SELECT backstop.

## Notes for the next worker
- Local runs of the live suites hit the env DB (test data created and cleaned up by the suites); no policies were changed anywhere outside CI.
- Earlier CI attempts failed only on the mutation step (ANSI colour parsing, then RETURNING backstop); fixed in later commits.
