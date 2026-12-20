import { describe, expect, it } from "vitest";
import { fetchServedPage } from "@/lib/staff/history-query";

function client(rows: unknown[] | null, error: { message: string } | null = null) {
  const calls: [string, ...unknown[]][] = [];
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "not", "gte", "or", "order", "limit"]) q[m] = (...a: unknown[]) => (calls.push([m, ...a]), q);
  q.then = (res: (v: unknown) => unknown) => res({ data: rows, error });
  return { calls, c: { from: (t: string) => (calls.push(["from", t]), q) } as never };
}
const row = (id: string, at: string) => ({ id, venue_id: "v1", table_id: null, table_name: "S", daily_number: 1, status: "served", note: null, created_at: at, served_at: at, order_items: [] });

describe("AS-137 upit istorije", () => {
  it("test_AS_137_query_filters_by_venue_served_status_cutoff_and_orders_newest_first_with_id_tiebreak", async () => {
    const { calls, c } = client([]);
    await fetchServedPage(c, "v1", { cutoff: "2026-12-13T10:00:00.000Z", cursor: null, pageSize: 2 });
    expect(calls).toContainEqual(["eq", "venue_id", "v1"]);
    expect(calls).toContainEqual(["eq", "status", "served"]);
    expect(calls).toContainEqual(["gte", "served_at", "2026-12-13T10:00:00.000Z"]);
    expect(calls).toContainEqual(["order", "served_at", { ascending: false }]);
    expect(calls).toContainEqual(["order", "id", { ascending: false }]);
    expect(calls).toContainEqual(["limit", 3]);
    expect(calls.some((x) => x[0] === "or")).toBe(false);
  });
  it("test_AS_137_second_page_uses_cursor_and_extra_row_means_has_more", async () => {
    const { calls, c } = client([row("a", "2026-12-20T10:00:00Z"), row("b", "2026-12-20T09:00:00Z"), row("c", "2026-12-20T08:00:00Z")]);
    const page = await fetchServedPage(c, "v1", { cutoff: "x", cursor: { served_at: "2026-12-20T11:00:00Z", id: "z" }, pageSize: 2 });
    expect(page.orders.map((o) => o.id)).toEqual(["a", "b"]);
    expect(page.hasMore).toBe(true);
    expect(page.orders[0].served_at).toBe("2026-12-20T10:00:00Z");
    expect(calls.find((x) => x[0] === "or")![1]).toContain("served_at.lt.");
  });
  it("test_AS_137_last_page_has_no_more_and_null_data_is_empty", async () => {
    expect((await fetchServedPage(client([row("a", "2026-12-20T10:00:00Z")]).c, "v1", { cutoff: "x", cursor: null })).hasMore).toBe(false);
    expect(await fetchServedPage(client(null).c, "v1", { cutoff: "x", cursor: null })).toEqual({ orders: [], hasMore: false });
  });
  it("test_AS_137_database_error_is_thrown", async () => {
    await expect(fetchServedPage(client(null, { message: "boom" }).c, "v1", { cutoff: "x", cursor: null })).rejects.toThrow("boom");
  });
});
