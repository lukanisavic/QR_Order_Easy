import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { addTables, TABLES_BULK_MAX, type TableDeps, type TableRow } from "@/lib/tables/tables";

const deps = (insert = vi.fn().mockResolvedValue({ error: null })): TableDeps => ({
  actor: async () => ({ venueId: "v1" }),
  existingNumbers: async () => [],
  insert,
  rename: vi.fn(),
  setActive: vi.fn(),
  activeOrderCount: async () => 0,
  remove: vi.fn(),
});

describe("AS-183 bulk table limit", () => {
  it("test_AS_183_exactly_50_tables_are_added_at_once", async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    expect(await addTables(deps(insert), { count: 50 })).toEqual({ ok: true });
    expect((insert.mock.calls[0][0] as TableRow[]).length).toBe(50);
    expect(TABLES_BULK_MAX).toBe(50);
  });
  it("test_AS_183_failure_more_than_50_rejected_with_message_and_no_write", async () => {
    for (const c of [51, "51", 100, 100000]) {
      const insert = vi.fn();
      expect(await addTables(deps(insert), { count: c })).toEqual({ ok: false, error: "countTooMany" });
      expect(insert).not.toHaveBeenCalled();
    }
  });
  it("test_AS_183_message_exists_in_both_locales", () => {
    const expected = { sr: "Najviše 50 stolova odjednom.", en: "At most 50 tables at once." };
    for (const l of ["sr", "en"] as const) {
      const j = JSON.parse(readFileSync(`messages/${l}.json`, "utf8"));
      expect(j.PanelTables.errors.countTooMany).toBe(expected[l]);
    }
  });
});
