import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, within, fireEvent, cleanup, waitFor, configure } from "@testing-library/react";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";
import { validateSubmitInput } from "@/lib/guest/order";

// CI je sporiji pod opterećenjem: duži limiti za asinhrona čekanja.
configure({ asyncUtilTimeout: 8000 });
vi.setConfig({ testTimeout: 30_000 });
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
const openCart = () => fireEvent.click(screen.getByTestId("cart-button"));

beforeEach(() => { window.localStorage.clear(); action.mockReset(); });
afterEach(cleanup);

describe("F151 robusno slanje (UI i šema)", () => {
  it("test_AS_176_same_product_in_two_rows_over_20_is_rejected_before_server", () => {
    const base = { token: "t".repeat(22), deviceToken: "d-12345678" };
    const r = validateSubmitInput({ ...base, items: [{ productId: U1, quantity: 15 }, { productId: U1, quantity: 6 }] });
    expect(r).toEqual({ ok: false, error: "invalid_quantity" });
    expect(validateSubmitInput({ ...base, items: [{ productId: U1, quantity: 10 }, { productId: U1, quantity: 10 }] }).ok).toBe(true);
  });

  it("test_AS_121_client_sends_expected_prices_only_as_comparison_not_as_item_price", async () => {
    action.mockResolvedValue({ ok: true, data: { id: "x", dailyNumber: 1 } });
    setup(); addEsp(); openCart();
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(action).toHaveBeenCalled());
    const sent = action.mock.calls[0][0];
    expect(sent.expectedPrices).toEqual({ [U1]: 1.5 });
    expect(sent.items).toEqual([{ productId: U1, quantity: 1 }]);
  });

  it("test_AS_121_price_changed_shows_new_price_keeps_cart_and_needs_second_confirmation", async () => {
    action.mockResolvedValueOnce({ ok: false, error: "price_changed", changes: [{ productId: U1, name: "Espresso", price: 9 }] });
    setup(); addEsp(); openCart();
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-error")).toHaveTextContent(/Espresso/));
    expect(screen.getByTestId("order-error").textContent).toMatch(/9/);
    expect(screen.getByTestId("cart-count")).toHaveTextContent("1");
    expect(screen.queryByTestId("order-confirmation")).toBeNull();
    expect(screen.getByTestId("cart-item-price").textContent).toMatch(/9/);
    await waitFor(() => expect((screen.getByTestId("order-submit") as HTMLButtonElement).disabled).toBe(false));
    action.mockResolvedValueOnce({ ok: true, data: { id: "x", dailyNumber: 2 } });
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-confirmation")).toBeTruthy());
    expect(action.mock.calls[1][0].expectedPrices).toEqual({ [U1]: 9 });
  });

  it("test_AS_108_retry_after_lost_response_reuses_key_and_new_attempt_gets_new_key", async () => {
    action.mockRejectedValueOnce(new Error("net"));
    setup(); addEsp(); openCart();
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-error")).toBeTruthy());
    action.mockResolvedValueOnce({ ok: true, data: { id: "x", dailyNumber: 3 } });
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-confirmation")).toBeTruthy());
    const [k1, k2] = [action.mock.calls[0][0].idempotencyKey, action.mock.calls[1][0].idempotencyKey];
    expect(k1).toBeTruthy();
    expect(k2).toBe(k1);
    // novi pokušaj (nova porudžbina) dobija novi ključ
    fireEvent.click(screen.getByTestId("order-done"));
    addEsp(); openCart();
    action.mockResolvedValueOnce({ ok: true, data: { id: "y", dailyNumber: 4 } });
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(3));
    expect(action.mock.calls[2][0].idempotencyKey).not.toBe(k1);
  });

  it("test_AS_120_deleted_product_named_from_cart_when_server_gives_only_id", async () => {
    action.mockResolvedValue({ ok: false, error: "product_unavailable", productId: U1 });
    setup(); addEsp(); openCart();
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-error")).toHaveTextContent("Espresso"));
  });

  it("test_AS_121_price_changed_without_details_falls_back_to_generic_error", async () => {
    action.mockResolvedValue({ ok: false, error: "price_changed", changes: [] });
    setup(); addEsp(); openCart();
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-error")).toBeTruthy());
    expect(screen.getByTestId("order-error").textContent).not.toMatch(/Cijena se promijenila/);
    expect(screen.getByTestId("cart-count")).toHaveTextContent("1");
  });

  it("test_AS_108_definitive_server_error_does_not_reuse_key_for_next_attempt", async () => {
    action.mockResolvedValueOnce({ ok: false, error: "table_inactive" });
    setup(); addEsp(); openCart();
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-error")).toBeTruthy());
    await waitFor(() => expect((screen.getByTestId("order-submit") as HTMLButtonElement).disabled).toBe(false));
    action.mockResolvedValueOnce({ ok: true, data: { id: "x", dailyNumber: 5 } });
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    expect(action.mock.calls[1][0].idempotencyKey).not.toBe(action.mock.calls[0][0].idempotencyKey);
  });
});
