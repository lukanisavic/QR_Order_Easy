import { describe, expect, it } from "vitest";
import { fetchActiveOrders, fetchOrderById } from "@/lib/staff/orders-query";
import type { StaffOrder } from "@/lib/staff/orders";

const mk = (id: string): StaffOrder => ({ id, venue_id: "v1", table_id: null, table_name: "Sto 3", daily_number: 1, status: "pending", note: null, created_at: "2026-12-20T10:00:00Z", items: [] });

describe("upiti za aktivne porudžbine", () => {
  const chain = (result: { data: unknown; error: unknown }, single = false) => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "order"]) q[m] = () => q;
    q.maybeSingle = async () => result;
    q.then = (r: (v: unknown) => unknown) => Promise.resolve(single ? result : result).then(r);
    return { from: () => q } as never;
  };
  const row = { ...mk("r"), order_items: [{ id: "i", name_snapshot: "Sok", quantity: 1, price_snapshot: 3.5, note: null, created_at: "1" }] };
  it("test_AS_123_fetchActiveOrders_returns_orders_with_items_and_throws_on_error", async () => {
    const list = await fetchActiveOrders(chain({ data: [row, row], error: null }), "v1");
    expect(list).toHaveLength(1);
    expect(list[0].items[0].name_snapshot).toBe("Sok");
    expect(await fetchActiveOrders(chain({ data: null, error: null }), "v1")).toEqual([]);
    await expect(fetchActiveOrders(chain({ data: null, error: { message: "x" } }), "v1")).rejects.toThrow("x");
  });
  it("test_AS_123_fetchOrderById_null_when_missing", async () => {
    expect((await fetchOrderById(chain({ data: row, error: null }), "v1", "r"))?.id).toBe("r");
    expect(await fetchOrderById(chain({ data: null, error: null }), "v1", "r")).toBeNull();
    await expect(fetchOrderById(chain({ data: null, error: { message: "y" } }), "v1", "r")).rejects.toThrow("y");
  });
});

