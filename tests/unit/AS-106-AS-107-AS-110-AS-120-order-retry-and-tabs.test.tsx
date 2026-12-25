import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor, act } from "@testing-library/react";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";
import { parseCart, refreshFromMenu } from "@/lib/guest/cart";
import { getAttemptKey, clearAttemptKey } from "@/lib/guest/order";
import { gt } from "@/lib/guest/t";

const action = vi.fn();
vi.mock("@/lib/guest/device-orders-client", () => ({ fetchDeviceOrders: vi.fn().mockResolvedValue({ ok: true, orders: [] }) }));
vi.mock("@/app/m/[token]/actions", () => ({
  submitOrderAction: (i: unknown) => action(i),
}));
import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import { openFirstCategory } from "./open-category-helper";

const U1 = "123e4567-e89b-42d3-a456-426614174001";
const cats: GuestCategory[] = [{ id: "c1", name: "Pića", position: 1, image_url: null }];
const mk = (price: number): GuestProduct[] => [
  { id: U1, category_id: "c1", name: "Espresso", description: null, price, is_unavailable: false, position: 1 },
];
const ui = (products = mk(1.5)) => <GuestMenuCart token={"t".repeat(22)} tableId="t1" categories={cats} products={products} />;
const add = () => { openFirstCategory(); fireEvent.click(screen.getByTestId("product-add")); };
const open = () => fireEvent.click(screen.getByTestId("cart-button"));
const send = async (n: number) => { fireEvent.click(screen.getByTestId("order-submit")); await waitFor(() => expect(action).toHaveBeenCalledTimes(n)); };
const key = (n: number) => action.mock.calls[n][0].idempotencyKey;
const KEY = "qr-cart:t1";

beforeEach(() => { window.localStorage.clear(); action.mockReset(); clearAttemptKey("t1"); });
afterEach(() => { vi.restoreAllMocks(); cleanup(); });

describe("F159 pouzdano ponovno slanje", () => {
  it("test_AS_110_general_note_survives_reload_and_retry_keeps_same_key", async () => {
    action.mockRejectedValue(new Error("net"));
    render(ui()); add(); open();
    fireEvent.change(screen.getByTestId("order-note-input"), { target: { value: "za terasu" } });
    await send(1); await screen.findByTestId("order-error");
    cleanup(); render(ui()); open();
    expect((screen.getByTestId("order-note-input") as HTMLInputElement).value).toBe("za terasu");
    await send(2);
    expect(key(1)).toBe(key(0));
  });

  it("test_AS_110_general_note_cleared_after_successful_send", async () => {
    action.mockResolvedValue({ ok: true, data: { id: "x", dailyNumber: 4 } });
    render(ui()); add(); open();
    fireEvent.change(screen.getByTestId("order-note-input"), { target: { value: "za terasu" } });
    await send(1); await screen.findByTestId("order-confirmation");
    expect(window.localStorage.getItem("qr-order-note:t1")).toBeNull();
    cleanup(); render(ui()); add(); open();
    expect((screen.getByTestId("order-note-input") as HTMLInputElement).value).toBe("");
  });

  it("test_AS_110_emptied_then_readded_cart_gets_new_key", async () => {
    action.mockRejectedValue(new Error("net"));
    render(ui()); add(); open(); await send(1); await screen.findByTestId("order-error");
    fireEvent.click(screen.getByTestId("cart-remove")); fireEvent.click(screen.getByTestId("cart-back-to-menu"));
    add(); open(); await send(2);
    expect(key(1)).not.toBe(key(0));
  });

  it("test_AS_110_decrease_to_zero_also_gets_new_key", async () => {
    action.mockRejectedValue(new Error("net"));
    render(ui()); add(); open(); await send(1); await screen.findByTestId("order-error");
    fireEvent.click(screen.getByTestId("cart-decrease")); fireEvent.click(screen.getByTestId("cart-back-to-menu"));
    add(); open(); await send(2);
    expect(key(1)).not.toBe(key(0));
  });

  it("test_AS_110_empty_initial_state_before_load_does_not_clear_key", async () => {
    action.mockRejectedValue(new Error("net"));
    render(ui()); add(); open(); await send(1); await screen.findByTestId("order-error");
    cleanup(); render(ui()); open(); await send(2);
    expect(key(1)).toBe(key(0));
  });

  it("test_AS_110_network_error_says_unknown_and_offers_my_orders_button", async () => {
    action.mockRejectedValue(new Error("net"));
    render(ui()); add(); open(); await send(1);
    expect((await screen.findByTestId("order-error")).textContent).toBe(gt("orderErrNetwork"));
    expect(gt("orderErrNetwork")).toContain("Moje porudžbine");
    fireEvent.click(screen.getByTestId("order-error-open-orders"));
    await waitFor(() => expect(screen.queryByTestId("cart-panel")).toBeNull());
    await screen.findByTestId("my-orders-empty");
  });

  it("test_AS_120_error_cleared_when_cart_changes", async () => {
    action.mockResolvedValue({ ok: false, error: "product_unavailable", productName: "Espresso" });
    render(ui()); add(); open(); await send(1);
    await screen.findByTestId("order-error");
    fireEvent.click(screen.getByTestId("cart-increase"));
    await waitFor(() => expect(screen.queryByTestId("order-error")).toBeNull());
  });

  it("test_AS_120_error_cleared_when_note_changes", async () => {
    action.mockResolvedValue({ ok: false, error: "product_unavailable", productName: "Espresso" });
    render(ui()); add(); open(); await send(1);
    await screen.findByTestId("order-error");
    fireEvent.change(screen.getByTestId("order-note-input"), { target: { value: "x" } });
    await waitFor(() => expect(screen.queryByTestId("order-error")).toBeNull());
  });

  it("test_AS_120_price_changed_message_stays_until_guest_changes_something", async () => {
    action.mockResolvedValue({ ok: false, error: "price_changed", changes: [{ productId: U1, name: "Espresso", price: 2 }] });
    render(ui()); add(); open(); await send(1);
    const err = await screen.findByTestId("order-error");
    expect(err.textContent).toContain("Espresso");
    expect(screen.getByTestId("order-error")).toBeTruthy();
    expect(screen.getByTestId("cart-total").textContent).toContain("2");
    fireEvent.click(screen.getByTestId("cart-increase"));
    await waitFor(() => expect(screen.queryByTestId("order-error")).toBeNull());
  });

  it("test_AS_110_attempt_key_kept_in_memory_when_storage_readable_but_not_writable", () => {
    const orig = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, k: string, v: string) {
      if (k.startsWith("qr-order-attempt")) throw new Error("quota");
      return orig.call(this, k, v);
    });
    const a = getAttemptKey("t1", "fp");
    expect(getAttemptKey("t1", "fp")).toBe(a);
  });
});

describe("F159 usklađeni tabovi", () => {
  it("test_AS_106_menu_price_applied_for_display_without_writing_cart_storage", () => {
    const stored = JSON.stringify([{ productId: U1, name: "Staro", price: 1.5, quantity: 2 }]);
    window.localStorage.setItem(KEY, stored);
    render(ui(mk(9)));
    open();
    expect(screen.getByTestId("cart-item-name").textContent).toBe("Espresso");
    expect(screen.getByTestId("cart-total").textContent).toContain("18");
    expect(window.localStorage.getItem(KEY)).toBe(stored);
  });

  it("test_AS_106_submit_uses_menu_price_as_expected_price", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([{ productId: U1, name: "Staro", price: 1.5, quantity: 1 }]));
    action.mockResolvedValue({ ok: true, data: { id: "x", dailyNumber: 1 } });
    render(ui(mk(9))); open(); await send(1);
    expect(action.mock.calls[0][0].expectedPrices).toEqual({ [U1]: 9 });
  });

  it("test_AS_107_two_tabs_with_different_menu_versions_settle", async () => {
    window.localStorage.setItem(KEY, JSON.stringify([{ productId: U1, name: "Espresso", price: 1.5, quantity: 1 }]));
    render(ui(mk(1.5)));
    let n = 0;
    for (; n < 50; n++) {
      const cur = window.localStorage.getItem(KEY)!;
      const b = JSON.stringify(refreshFromMenu(parseCart(cur), mk(9)));
      if (b === cur) break;
      window.localStorage.setItem(KEY, b);
      await act(async () => { window.dispatchEvent(new StorageEvent("storage", { key: KEY, newValue: b })); });
    }
    expect(n).toBeLessThan(3);
  });

  it("test_AS_107_old_cart_format_still_loads", () => {
    window.localStorage.setItem(KEY, JSON.stringify([{ productId: U1, name: "Espresso", price: 1.5, quantity: 3 }]));
    render(ui());
    expect(screen.getByTestId("cart-count").textContent).toBe("3");
  });
});
