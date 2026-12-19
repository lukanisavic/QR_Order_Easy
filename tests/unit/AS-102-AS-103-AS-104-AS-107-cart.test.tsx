import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, within, fireEvent, cleanup } from "@testing-library/react";
import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import {
  addToCart,
  setQuantity,
  removeFromCart,
  parseCart,
  loadCart,
  saveCart,
  cartStorageKey as cartKey,
} from "@/lib/guest/cart";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";
import { openFirstCategory } from "./open-category-helper";

const cats: GuestCategory[] = [{ id: "c1", name: "Pića", position: 1, image_url: null }];
const mk = (o: Partial<GuestProduct> = {}): GuestProduct => ({
  id: "p1", category_id: "c1", name: "Espresso", description: null, price: 1.5,
  is_unavailable: false, position: 1, ...o,
});
const prods = [mk(), mk({ id: "p2", name: "Sok", price: 3.5, position: 2 })];

const renderCart = (tableId = "t1") =>
  render(<GuestMenuCart tableId={tableId} categories={cats} products={prods} />);
const add = (name: string) => {
  openFirstCategory();
  fireEvent.click(within(screen.getByText(name).closest("li")!).getByTestId("product-add"));
};
const count = () => screen.getByTestId("cart-count").textContent;

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("AS-102 dodavanje u korpu", () => {
  it("test_AS_102_add_updates_counter_immediately", () => {
    renderCart();
    expect(count()).toBe("0");
    add("Espresso");
    expect(count()).toBe("1");
    add("Espresso");
    add("Sok");
    expect(count()).toBe("3");
  });
  it("test_AS_102_unavailable_product_cannot_be_added", () => {
    const p = mk({ is_unavailable: true });
    expect(addToCart([], p)).toEqual([]);
  });
});

describe("AS-103 promjena količine", () => {
  it("test_AS_103_change_quantity_in_cart", () => {
    renderCart();
    add("Espresso");
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.click(screen.getByTestId("cart-increase"));
    fireEvent.click(screen.getByTestId("cart-increase"));
    expect(screen.getByTestId("cart-item-qty")).toHaveTextContent("3");
    expect(screen.getByTestId("cart-item-price")).toHaveTextContent(/4,50\s€/);
    fireEvent.click(screen.getByTestId("cart-decrease"));
    expect(screen.getByTestId("cart-item-qty")).toHaveTextContent("2");
    expect(count()).toBe("2");
  });
  it("test_AS_103_quantity_zero_or_invalid_removes_and_is_capped", () => {
    const items = addToCart([], mk());
    expect(setQuantity(items, "p1", 0)).toEqual([]);
    expect(setQuantity(items, "p1", NaN)).toEqual([]);
    expect(setQuantity(items, "p1", 5000)[0].quantity).toBe(20);
  });
});

describe("AS-104 uklanjanje stavke", () => {
  it("test_AS_104_remove_item_and_show_empty_state", () => {
    renderCart();
    add("Espresso");
    add("Sok");
    fireEvent.click(screen.getByTestId("cart-button"));
    const first = screen.getAllByTestId("cart-item")[0];
    fireEvent.click(within(first).getByTestId("cart-remove"));
    expect(screen.getAllByTestId("cart-item")).toHaveLength(1);
    expect(count()).toBe("1");
    fireEvent.click(screen.getByTestId("cart-remove"));
    expect(screen.getByTestId("cart-empty")).toHaveTextContent("Korpa je prazna");
    expect(count()).toBe("0");
  });
  it("test_AS_104_remove_unknown_id_is_noop", () => {
    const items = addToCart([], mk());
    expect(removeFromCart(items, "nope")).toEqual(items);
  });
});

describe("AS-107 trajnost korpe", () => {
  it("test_AS_107_cart_survives_remount_like_page_refresh", () => {
    const { unmount } = renderCart();
    add("Espresso");
    add("Espresso");
    unmount();
    renderCart();
    expect(count()).toBe("2");
  });
  it("test_AS_107_cart_is_per_table", () => {
    const { unmount } = renderCart("t1");
    add("Espresso");
    unmount();
    renderCart("t2");
    expect(count()).toBe("0");
    expect(loadCart("t1")).toHaveLength(1);
  });
  it("test_AS_107_corrupt_storage_gives_empty_cart", () => {
    expect(parseCart("{not json")).toEqual([]);
    expect(parseCart('{"a":1}')).toEqual([]);
    expect(parseCart('[{"productId":1}]')).toEqual([]);
    expect(parseCart(null)).toEqual([]);
    window.localStorage.setItem(cartKey("t1"), "garbage");
    renderCart("t1");
    expect(count()).toBe("0");
  });
  it("test_AS_107_storage_failure_does_not_crash", () => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error("quota");
    };
    try {
      expect(() => saveCart("t1", [])).not.toThrow();
      renderCart();
      add("Espresso");
      expect(count()).toBe("1");
    } finally {
      Storage.prototype.setItem = orig;
    }
  });
});
