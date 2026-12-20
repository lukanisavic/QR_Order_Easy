import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, within, fireEvent, cleanup, waitFor, act } from "@testing-library/react";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";
import { parseCart, removeSent, refreshFromMenu } from "@/lib/guest/cart";
import { mapRpcResult } from "@/lib/guest/order";

const action = vi.fn();
vi.mock("@/app/m/[token]/actions", () => ({ submitOrderAction: (i: unknown) => action(i) }));
import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import { openFirstCategory } from "./open-category-helper";

const U1 = "123e4567-e89b-42d3-a456-426614174001";
const U2 = "123e4567-e89b-42d3-a456-426614174002";
const cats: GuestCategory[] = [{ id: "c1", name: "Pića", position: 1, image_url: null }];
const mk = (id: string, name: string, price: number, extra: Partial<GuestProduct> = {}): GuestProduct => ({
  id, category_id: "c1", name, description: null, price, is_unavailable: false, position: 1, ...extra,
});
const prods = [mk(U1, "Espresso", 1.5), mk(U2, "Sok", 3.5)];
const ui = (products: GuestProduct[]) => (
  <GuestMenuCart token={"t".repeat(22)} tableId="t1" categories={cats} products={products} />
);
const add = (name: string) => { openFirstCategory(); fireEvent.click(within(screen.getByText(name).closest("li")!).getByTestId("product-add")); };
const KEY = "qr-cart:t1";

beforeEach(() => { window.localStorage.clear(); action.mockReset(); });
afterEach(cleanup);

describe("F148 stanje korpe", () => {
  it("test_AS_110_close_via_cart_close_then_new_order_shows_submit_not_old_confirmation", async () => {
    action.mockResolvedValue({ ok: true, data: { id: "x", dailyNumber: 1 } });
    render(ui(prods));
    add("Espresso");
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-confirmation")).toBeTruthy());
    fireEvent.click(screen.getByTestId("cart-close"));
    add("Sok");
    fireEvent.click(screen.getByTestId("cart-button"));
    expect(screen.queryByTestId("order-confirmation")).toBeNull();
    expect(screen.getByTestId("order-submit")).toBeTruthy();
    action.mockResolvedValue({ ok: true, data: { id: "y", dailyNumber: 2 } });
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-number")).toHaveTextContent("#2"));
  });

  it("test_AS_110_adding_item_clears_stale_confirmation", async () => {
    action.mockResolvedValue({ ok: true, data: { id: "x", dailyNumber: 1 } });
    render(ui(prods));
    add("Espresso");
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-confirmation")).toBeTruthy());
    add("Sok"); // dodavanje dok je panel (stara potvrda) još otvoren u stanju
    expect(screen.queryByTestId("order-confirmation")).toBeNull();
  });

  it("test_AS_106_price_change_and_reload_show_current_price_in_total", () => {
    window.localStorage.setItem(KEY, JSON.stringify([{ productId: U1, name: "Espresso", price: 1.5, quantity: 2 }]));
    render(ui([mk(U1, "Espresso novi", 2)]));
    fireEvent.click(screen.getByTestId("cart-button"));
    expect(screen.getByTestId("cart-item-name")).toHaveTextContent("Espresso novi");
    expect(screen.getByTestId("cart-total").textContent).toMatch(/4[,.]00/);
    // F159: osvježeno samo za prikaz; sačuvana korpa se ne prepisuje (dva taba se ne smiju prepisivati)
    expect(JSON.parse(window.localStorage.getItem(KEY)!)[0]).toMatchObject({ price: 1.5, name: "Espresso" });
  });

  it("test_AS_106_products_prop_change_refreshes_price", () => {
    const { rerender } = render(ui(prods));
    add("Espresso");
    rerender(ui([mk(U1, "Espresso", 3), prods[1]]));
    fireEvent.click(screen.getByTestId("cart-button"));
    expect(screen.getByTestId("cart-total").textContent).toMatch(/3[,.]00/);
  });

  it("test_AS_120_product_deleted_while_in_cart_is_marked_removable_and_blocks_send_with_name", () => {
    window.localStorage.setItem(KEY, JSON.stringify([
      { productId: U1, name: "Espresso", price: 1.5, quantity: 1 },
      { productId: U2, name: "Sok", price: 3.5, quantity: 1 },
    ]));
    render(ui([prods[0]])); // Sok obrisan
    fireEvent.click(screen.getByTestId("cart-button"));
    const sok = screen.getAllByTestId("cart-item").find((e) => e.textContent?.includes("Sok"))!;
    expect(within(sok).getByTestId("cart-item-unavailable")).toBeTruthy();
    expect(screen.getByTestId("cart-total").textContent).toMatch(/1[,.]50/);
    fireEvent.click(screen.getByTestId("order-submit"));
    expect(screen.getByTestId("order-error")).toHaveTextContent("Sok");
    expect(action).not.toHaveBeenCalled();
    fireEvent.click(within(sok).getByTestId("cart-remove"));
    expect(screen.getAllByTestId("cart-item")).toHaveLength(1);
  });

  it("test_AS_120_server_rejection_with_product_id_only_names_item_from_cart", async () => {
    action.mockResolvedValue({ ok: false, error: "product_unavailable", productId: U1 });
    render(ui(prods));
    add("Espresso");
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-error")).toHaveTextContent("Espresso"));
  });

  it("test_AS_120_rpc_result_maps_product_id", () => {
    expect(mapRpcResult({ ok: false, error: "product_unavailable", product_id: U1, product_name: null })).toEqual({
      ok: false, error: "product_unavailable", productId: U1,
    });
  });

  it("test_AS_109_item_added_during_send_stays_in_cart", async () => {
    let resolve!: (v: unknown) => void;
    action.mockReturnValue(new Promise((r) => { resolve = r; }));
    render(ui(prods));
    add("Espresso");
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.click(screen.getByTestId("order-submit"));
    add("Sok");
    await act(async () => { resolve({ ok: true, data: { id: "x", dailyNumber: 3 } }); });
    await waitFor(() => expect(screen.getByTestId("cart-count")).toHaveTextContent("1"));
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toMatchObject([{ productId: U2, quantity: 1 }]);
  });

  it("test_AS_109_removeSent_subtracts_only_sent_quantity", () => {
    const cur = [{ productId: U1, name: "a", price: 1, quantity: 3 }, { productId: U2, name: "b", price: 1, quantity: 1 }];
    const sent = [{ productId: U1, name: "a", price: 1, quantity: 2 }, { productId: U2, name: "b", price: 1, quantity: 1 }];
    expect(removeSent(cur, sent)).toEqual([{ productId: U1, name: "a", price: 1, quantity: 1 }]);
  });

  it("test_AS_107_storage_event_syncs_cart_from_other_tab", async () => {
    render(ui(prods));
    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");
    const raw = JSON.stringify([{ productId: U1, name: "Espresso", price: 1.5, quantity: 2 }]);
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: KEY, newValue: raw }));
    });
    expect(screen.getByTestId("cart-count")).toHaveTextContent("2");
  });

  it("test_AS_107_stored_quantity_over_limit_is_clamped_not_dropped", () => {
    const out = parseCart(JSON.stringify([{ productId: U1, name: "a", price: 1, quantity: 35 }]));
    expect(out).toHaveLength(1);
    expect(out[0].quantity).toBe(20);
    expect(refreshFromMenu(out, [mk(U1, "a", 1)])).toBe(out);
  });
});
