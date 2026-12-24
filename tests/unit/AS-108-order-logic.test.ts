import { describe, it, expect } from "vitest";
import { mapRpcResult, toOrderItems } from "@/lib/guest/order";
import { validateSubmitInput } from "@/lib/guest/order-schema";

const U = "123e4567-e89b-42d3-a456-426614174000";
const base = { token: "t".repeat(22), deviceToken: "d-12345678", items: [{ productId: U, quantity: 1 }] };

describe("F046 logika slanja porudžbine", () => {
  it("test_AS_108_empty_cart_rejected", () => {
    expect(validateSubmitInput({ ...base, items: [] })).toEqual({ ok: false, error: "empty_cart" });
  });
  it("test_AS_121_client_cannot_send_price_or_name", () => {
    const r = validateSubmitInput({ ...base, items: [{ productId: U, quantity: 1, price: 0.01 }] });
    expect(r.ok).toBe(false);
    const items = toOrderItems([{ productId: U, name: "X", price: 0.01, quantity: 2, note: " bez " }]);
    expect(items).toEqual([{ productId: U, quantity: 2, note: "bez" }]);
    expect(JSON.stringify(items)).not.toMatch(/price|name/);
  });
  it("test_AS_108_failure_branches_invalid_input", () => {
    expect(validateSubmitInput({ ...base, items: [{ productId: U, quantity: 21 }] })).toEqual({ ok: false, error: "invalid_quantity" });
    expect(validateSubmitInput({ ...base, items: [{ productId: U, quantity: 0 }] })).toEqual({ ok: false, error: "invalid_quantity" });
    expect(validateSubmitInput({ ...base, items: [{ productId: "x", quantity: 1 }] })).toEqual({ ok: false, error: "invalid_items" });
    expect(validateSubmitInput({ ...base, items: [{ productId: U, quantity: 1, note: "a".repeat(201) }] })).toEqual({ ok: false, error: "note_too_long" });
    expect(validateSubmitInput({ ...base, note: "a".repeat(201) })).toEqual({ ok: false, error: "note_too_long" });
    expect(validateSubmitInput({ ...base, items: Array(51).fill({ productId: U, quantity: 1 }) })).toEqual({ ok: false, error: "too_many_items" });
    expect(validateSubmitInput({ ...base, deviceToken: "x" })).toEqual({ ok: false, error: "invalid_device" });
    expect(validateSubmitInput({ ...base, note: "a".repeat(200), items: [{ productId: U, quantity: 20, note: "b".repeat(200) }] }).ok).toBe(true);
  });
  it("test_AS_120_rpc_result_maps_product_name", () => {
    expect(mapRpcResult({ ok: false, error: "product_unavailable", product_name: "Sok" })).toEqual({ ok: false, error: "product_unavailable", productName: "Sok" });
    expect(mapRpcResult({ ok: true, id: U, daily_number: 7 })).toEqual({ ok: true, data: { id: U, dailyNumber: 7 } });
    expect(mapRpcResult(null)).toEqual({ ok: false, error: "unknown" });
    expect(mapRpcResult({ ok: false, error: "bogus" })).toEqual({ ok: false, error: "unknown" });
    expect(mapRpcResult({ ok: false, error: "table_inactive" })).toEqual({ ok: false, error: "table_inactive" });
  });
});
