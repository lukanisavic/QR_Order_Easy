import { describe, it, expect } from "vitest";
import { mapDeviceOrders } from "@/lib/guest/device";

const base = { id: "o1", daily_number: 3, status: "pending", note: null, reject_reason: null, created_at: "2026-12-17T10:00:00Z", table_name: "Sto 1" };

describe("F047 mapDeviceOrders", () => {
  it("test_AS_113_maps_orders_with_items_and_total", () => {
    const r = mapDeviceOrders([{ ...base, items: [{ name: "Espresso", price: "1.50", quantity: 2, note: "bez šećera" }, { name: "Sok", price: 3.5, quantity: 1, note: null }] }]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ id: "o1", dailyNumber: 3, status: "pending", tableName: "Sto 1", total: 6.5 });
    expect(r[0].items[0]).toMatchObject({ name: "Espresso", price: 1.5, note: "bez šećera" });
  });
  it("test_AS_113_non_array_or_garbage_gives_empty", () => {
    expect(mapDeviceOrders(null)).toEqual([]);
    expect(mapDeviceOrders({})).toEqual([]);
    expect(mapDeviceOrders([null, 5, { id: 1 }, { ...base, status: "weird", items: [] }])).toEqual([]);
  });
});
