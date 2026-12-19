import { describe, it, expect } from "vitest";
import { mapRpcResult, toExpectedPrices } from "@/lib/guest/order";

const U1 = "123e4567-e89b-42d3-a456-426614174001";

describe("F151 mapiranje odgovora price_changed", () => {
  it("test_AS_121_maps_changes_with_numeric_and_string_prices", () => {
    const r = mapRpcResult({
      ok: false,
      error: "price_changed",
      changes: [{ product_id: U1, name: "Kafa", price: 2 }, { product_id: "u2", name: "Sok", price: "3.50" }],
    });
    expect(r).toEqual({
      ok: false,
      error: "price_changed",
      changes: [{ productId: U1, name: "Kafa", price: 2 }, { productId: "u2", name: "Sok", price: 3.5 }],
    });
  });
  it("test_AS_121_drops_malformed_changes_and_tolerates_missing_array", () => {
    const r = mapRpcResult({
      ok: false,
      error: "price_changed",
      changes: [null, { product_id: 5, price: 1 }, { product_id: U1, price: "abc" }, { product_id: U1, price: 4 }],
    });
    expect(r).toEqual({ ok: false, error: "price_changed", changes: [{ productId: U1, name: "", price: 4 }] });
    expect(mapRpcResult({ ok: false, error: "price_changed" })).toEqual({ ok: false, error: "price_changed", changes: [] });
  });
  it("test_AS_121_non_price_errors_carry_no_changes_and_unknown_error_is_unknown", () => {
    expect(mapRpcResult({ ok: false, error: "empty_cart" })).toEqual({ ok: false, error: "empty_cart" });
    expect(mapRpcResult({ ok: false, error: "nope" })).toEqual({ ok: false, error: "unknown" });
    expect(mapRpcResult(null)).toEqual({ ok: false, error: "unknown" });
  });
  it("test_AS_121_expected_prices_map_product_to_displayed_price", () => {
    expect(toExpectedPrices([{ productId: U1, name: "Kafa", price: 2, quantity: 3 }])).toEqual({ [U1]: 2 });
  });
});
