import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const files = readdirSync(join(process.cwd(), "supabase", "migrations"))
  .filter((f) => f.endsWith(".sql"))
  .sort();
const idx = (name: string) => {
  const i = files.findIndex((f) => f.endsWith(`_${name}.sql`));
  expect(i, `migration ${name} exists`).toBeGreaterThanOrEqual(0);
  return i;
};

describe("AS-066 migration file order", () => {
  it("test_AS_066_base_tables_sort_before_dependents", () => {
    expect(idx("venues_profiles")).toBeLessThan(idx("rls_venue_status"));
    expect(idx("venues_profiles")).toBeLessThan(idx("profiles_update_venue_check"));
    expect(idx("menu")).toBeLessThan(idx("reorder_categories_rpc"));
    expect(idx("tables_orders")).toBeLessThan(idx("table_delete_guard"));
    expect(idx("rls_policies")).toBeLessThan(idx("rls_venue_status"));
  });
  it("test_AS_066_rpc_sorts_before_validation", () => {
    expect(idx("reorder_categories_rpc")).toBeLessThan(idx("reorder_categories_validation"));
  });
});
