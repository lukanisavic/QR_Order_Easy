import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261214081452_reorder_categories_validation.sql", "utf8");

describe("reorder_categories RPC validation migration", () => {
  it("test_AS_066_rpc_stays_security_invoker_and_not_callable_by_anon", () => {
    expect(sql).toMatch(/security invoker/i);
    expect(sql).not.toMatch(/security definer/i);
    expect(sql).toMatch(/revoke all on function public\.reorder_categories\(uuid, uuid\[\]\) from public, anon/i);
  });
  it("test_AS_066_rpc_locks_rows_and_rejects_partial_duplicate_foreign_lists", () => {
    expect(sql).toMatch(/for update/i);
    expect(sql).toMatch(/duplicate or null ids/);
    expect(sql).toMatch(/does not cover all venue categories/);
    expect(sql).toMatch(/foreign category id/);
  });
  it("test_AS_066_rpc_raises_on_row_count_mismatch_so_transaction_rolls_back", () => {
    expect(sql).toMatch(/if n <> total then\s+raise exception/);
  });
});
