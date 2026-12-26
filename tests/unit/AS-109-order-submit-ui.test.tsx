import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, within, fireEvent, cleanup, waitFor } from "@testing-library/react";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";

const action = vi.fn();
vi.mock("@/app/m/[token]/actions", () => ({ submitOrderAction: (i: unknown) => action(i) }));
import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import { openFirstCategory } from "./open-category-helper";

const U1 = "123e4567-e89b-42d3-a456-426614174001";
const cats: GuestCategory[] = [{ id: "c1", name: "Pića", position: 1, image_url: null }];
const prods: GuestProduct[] = [
  { id: U1, category_id: "c1", name: "Espresso", description: null, price: 1.5, is_unavailable: false, position: 1 },
];
const setup = () => render(<GuestMenuCart token={"t".repeat(22)} tableId="t1" categories={cats} products={prods} />);
const addEsp = () => { openFirstCategory(); fireEvent.click(within(screen.getByText("Espresso").closest("li")!).getByTestId("product-add")); };

beforeEach(() => { window.localStorage.clear(); action.mockReset(); });
afterEach(cleanup);

describe("F046 slanje porudžbine (UI)", () => {
  it("test_AS_108_empty_cart_has_no_submit_and_never_calls_server", () => {
    setup();
    fireEvent.click(screen.getByTestId("cart-button"));
    expect(screen.queryByTestId("order-submit")).toBeNull();
    expect(screen.getByTestId("cart-empty")).toBeTruthy();
    expect(action).not.toHaveBeenCalled();
  });
  it("test_AS_109_confirmation_shown_and_cart_cleared", async () => {
    action.mockResolvedValue({ ok: true, data: { id: "x", dailyNumber: 12 } });
    setup();
    addEsp();
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-confirmation")).toBeTruthy());
    expect(screen.getByTestId("order-number")).toHaveTextContent("#12");
    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");
    await waitFor(() => expect(window.localStorage.getItem("qr-cart:t1")).toBe("[]"));
    const sent = action.mock.calls[0][0];
    expect(sent.items).toEqual([{ productId: U1, quantity: 1 }]);
    expect(JSON.stringify(sent)).not.toMatch(/price|Espresso/);
  });
  it("test_AS_120_unavailable_product_error_names_product_and_keeps_cart", async () => {
    action.mockResolvedValue({ ok: false, error: "product_unavailable", productName: "Espresso" });
    setup();
    addEsp();
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-error")).toHaveTextContent("Espresso"));
    expect(screen.getByTestId("cart-count")).toHaveTextContent("1");
  });
  it("test_AS_108_network_failure_shows_error_keeps_cart", async () => {
    action.mockRejectedValue(new Error("net"));
    setup();
    addEsp();
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-error")).toBeTruthy());
    expect(screen.getByTestId("cart-count")).toHaveTextContent("1");
  });
  it("test_AS_118_menu_offers_no_payment", () => {
    setup();
    addEsp();
    fireEvent.click(screen.getByTestId("cart-button"));
    // F216: „Plati“ u donjoj traci je zahtjev konobaru (AS-115), ne plaćanje; korpa ne nudi ništa za plaćanje
    const cart = screen.getByTestId("cart-panel");
    expect(cart.textContent ?? "").not.toMatch(/plać|plaćanj|plati|kartic|gotovin|card|payment/i);
    expect(cart.querySelector('[data-testid*="pay"]')).toBeNull();
    expect(document.body.textContent ?? "").not.toMatch(/plać|plaćanj|kartic|gotovin|card|payment/i);
    expect(document.querySelector('input[type="tel"], input[autocomplete^="cc-"]')).toBeNull();
  });
});
