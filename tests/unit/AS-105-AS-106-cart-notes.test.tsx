import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, within, fireEvent, cleanup } from "@testing-library/react";
import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import { setNote, parseCart, addToCart, loadCart, cartTotal } from "@/lib/guest/cart";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";
import { openFirstCategory } from "./open-category-helper";

const cats: GuestCategory[] = [{ id: "c1", name: "Pića", position: 1, image_url: null }];
const mk = (o: Partial<GuestProduct> = {}): GuestProduct => ({
  id: "p1", category_id: "c1", name: "Espresso", description: null, price: 1.5,
  is_unavailable: false, position: 1, ...o,
});
const prods = [mk(), mk({ id: "p2", name: "Sok", price: 3.5, position: 2 })];
const renderCart = () => render(<GuestMenuCart tableId="t1" categories={cats} products={prods} />);
const add = (name: string) => {
  openFirstCategory();
  fireEvent.click(within(screen.getByText(name).closest("li")!).getByTestId("product-add"));
};

beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("AS-105 napomena na stavci", () => {
  it("test_AS_105_guest_can_add_note_and_it_persists", () => {
    renderCart();
    add("Espresso");
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.change(screen.getByTestId("cart-item-note-input"), { target: { value: "bez salate" } });
    expect(screen.getByTestId("cart-item-note")).toHaveTextContent("bez salate");
    expect(loadCart("t1")[0].note).toBe("bez salate");
  });
  it("test_AS_105_note_limited_to_200_chars", () => {
    expect(setNote(addToCart([], mk()), "p1", "a".repeat(200))[0].note).toHaveLength(200);
    expect(setNote(addToCart([], mk()), "p1", "a".repeat(250))[0].note).toHaveLength(200);
    renderCart();
    add("Espresso");
    fireEvent.click(screen.getByTestId("cart-button"));
    // F155: bez HTML maxlength (broji UTF-16 jedinice, emoji kao 2); granicu drži normalizeNote po tačkama koda, kao baza.
    const input = screen.getByTestId("cart-item-note-input");
    expect(input).not.toHaveAttribute("maxlength");
    fireEvent.change(input, { target: { value: "😀".repeat(200) } });
    expect(Array.from((input as HTMLInputElement).value)).toHaveLength(200);
    expect(screen.getByTestId("cart-item-note-counter")).toHaveTextContent("200/200");
    fireEvent.change(input, { target: { value: "😀".repeat(201) } });
    expect(Array.from((input as HTMLInputElement).value)).toHaveLength(200);
  });
  it("test_AS_105_empty_note_removed_and_bad_stored_note_ignored", () => {
    const withNote = setNote(addToCart([], mk()), "p1", "x");
    expect(setNote(withNote, "p1", "  ")[0].note).toBeUndefined();
    expect(parseCart(JSON.stringify([{ productId: "p", name: "n", price: 1, quantity: 1, note: 5 }]))).toEqual([]);
  });
  it("test_AS_105_note_only_affects_its_own_item", () => {
    let items = addToCart(addToCart([], mk()), mk({ id: "p2", name: "Sok" }));
    items = setNote(items, "p1", "led");
    expect(items[1].note).toBeUndefined();
  });
});

describe("AS-106 pregled korpe", () => {
  it("test_AS_106_cart_shows_items_quantities_notes_and_total", () => {
    renderCart();
    add("Espresso");
    add("Espresso");
    add("Sok");
    fireEvent.click(screen.getByTestId("cart-button"));
    const rows = screen.getAllByTestId("cart-item");
    expect(rows).toHaveLength(2);
    fireEvent.change(within(rows[1]).getByTestId("cart-item-note-input"), { target: { value: "bez leda" } });
    expect(within(rows[0]).getByTestId("cart-item-name")).toHaveTextContent("Espresso");
    expect(within(rows[0]).getByTestId("cart-item-qty")).toHaveTextContent("2");
    expect(within(rows[1]).getByTestId("cart-item-note")).toHaveTextContent("bez leda");
    expect(screen.getByTestId("cart-total")).toHaveTextContent(/6,50\s€/);
    expect(cartTotal(loadCart("t1"))).toBe(6.5);
  });
  it("test_AS_106_empty_cart_shows_empty_state", () => {
    renderCart();
    fireEvent.click(screen.getByTestId("cart-button"));
    expect(screen.getByTestId("cart-empty")).toBeInTheDocument();
  });
});
