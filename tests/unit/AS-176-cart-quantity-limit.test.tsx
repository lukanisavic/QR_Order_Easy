import { describe, it, expect } from "vitest";
import { addToCart, setQuantity, MAX_QUANTITY, type CartItem } from "@/lib/guest/cart";

const product = { id: "p1", name: "Kafa", price: 2 } as never;

describe("AS-176 cart quantity limit", () => {
  it("test_AS_176_guest_cannot_exceed_20_per_item", () => {
    expect(MAX_QUANTITY).toBe(20);
    let items: CartItem[] = [];
    for (let i = 0; i < 30; i++) items = addToCart(items, product);
    expect(items).toHaveLength(1);
    expect(items[0].quantity).toBe(20);
    expect(setQuantity(items, "p1", 21)[0].quantity).toBe(20);
    expect(setQuantity(items, "p1", 1000)[0].quantity).toBe(20);
  });
});
