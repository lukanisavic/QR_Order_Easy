import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, within, fireEvent, cleanup, waitFor, configure } from "@testing-library/react";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";
import { newId, getAttemptKey } from "@/lib/guest/order";
import { validateSubmitInput } from "@/lib/guest/order-schema";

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
    await waitFor(() => expect((screen.getByTestId("order-submit") as HTMLButtonElement).disabled).toBe(false));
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

describe("F157 rubni slučajevi slanja", () => {
  const enabled = () => waitFor(() => expect((screen.getByTestId("order-submit") as HTMLButtonElement).disabled).toBe(false));
  const attemptKeyName = "qr-order-attempt:t1";

  it("test_AS_176_uppercase_and_lowercase_uuid_are_one_product_sum_21_rejected", () => {
    const base = { token: "t".repeat(22), deviceToken: "d-12345678" };
    const r = validateSubmitInput({ ...base, items: [{ productId: U1, quantity: 11 }, { productId: U1.toUpperCase(), quantity: 10 }] });
    expect(r).toEqual({ ok: false, error: "invalid_quantity" });
  });

  it("test_AS_108_lost_response_then_reload_reuses_same_key", async () => {
    action.mockRejectedValueOnce(new Error("net"));
    const first = setup(); addEsp(); openCart();
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-error")).toBeTruthy());
    const k1 = action.mock.calls[0][0].idempotencyKey;
    first.unmount(); // osvježavanje stranice: korpa i ključ ostaju u localStorage
    setup(); openCart();
    await waitFor(() => expect(screen.getByTestId("cart-count")).toHaveTextContent("1"));
    await enabled();
    action.mockResolvedValueOnce({ ok: true, data: { id: "x", dailyNumber: 7 } });
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-confirmation")).toBeTruthy());
    expect(action.mock.calls[1][0].idempotencyKey).toBe(k1);
    expect(window.localStorage.getItem(attemptKeyName)).toBeNull();
  });

  it("test_AS_108_same_cart_after_confirmed_success_gets_new_key", async () => {
    action.mockResolvedValue({ ok: true, data: { id: "x", dailyNumber: 1 } });
    setup(); addEsp(); openCart();
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-confirmation")).toBeTruthy());
    fireEvent.click(screen.getByTestId("order-done"));
    addEsp(); openCart();
    await enabled();
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    expect(action.mock.calls[1][0].idempotencyKey).not.toBe(action.mock.calls[0][0].idempotencyKey);
  });

  it("test_AS_108_expired_key_is_replaced_and_fresh_key_is_kept", () => {
    const t0 = 1_000_000;
    const k = getAttemptKey("tx", "fp", t0);
    expect(getAttemptKey("tx", "fp", t0 + 9 * 60_000)).toBe(k);
    const k2 = getAttemptKey("tx", "fp", t0 + 10 * 60_000 + 1);
    expect(k2).not.toBe(k);
    expect(getAttemptKey("tx", "other", t0 + 10 * 60_000 + 2)).not.toBe(k2);
    window.localStorage.setItem("qr-order-attempt:ty", "not json");
    expect(getAttemptKey("ty", "fp", t0)).toMatch(/^k-/);
    window.localStorage.setItem("qr-order-attempt:tz", JSON.stringify({ key: 1 }));
    expect(getAttemptKey("tz", "fp", t0)).toMatch(/^k-/);
    // sat unazad (zapis iz budućnosti) se ne smatra važećim
    const k3 = getAttemptKey("tw", "fp", t0);
    expect(getAttemptKey("tw", "fp", t0 - 5)).not.toBe(k3);
  });

  it("test_AS_108_submit_works_without_randomUUID_using_getRandomValues", async () => {
    const orig = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      action.mockResolvedValue({ ok: true, data: { id: "x", dailyNumber: 1 } });
      setup(); addEsp(); openCart();
      fireEvent.click(screen.getByTestId("order-submit"));
      await waitFor(() => expect(screen.getByTestId("order-confirmation")).toBeTruthy());
      expect(String(action.mock.calls[0][0].idempotencyKey)).toMatch(/^k-[0-9a-f-]{36}$/);
      expect(String(action.mock.calls[0][0].deviceToken)).toMatch(/^d-/);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: orig, configurable: true });
    }
  });

  it("test_AS_108_newId_falls_back_to_math_random_without_crypto_functions", () => {
    const origU = crypto.randomUUID, origG = crypto.getRandomValues;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    Object.defineProperty(crypto, "getRandomValues", { value: undefined, configurable: true });
    try {
      expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: origU, configurable: true });
      Object.defineProperty(crypto, "getRandomValues", { value: origG, configurable: true });
    }
  });

  it("test_AS_108_blocked_storage_does_not_break_submit_and_key_is_reused_in_memory", async () => {
    const spyGet = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    const spySet = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    const spyRem = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => { throw new Error("blocked"); });
    try {
      action.mockRejectedValueOnce(new Error("net"));
      setup(); addEsp(); openCart();
      fireEvent.click(screen.getByTestId("order-submit"));
      await waitFor(() => expect(screen.getByTestId("order-error")).toBeTruthy());
      await enabled();
      action.mockResolvedValueOnce({ ok: true, data: { id: "x", dailyNumber: 1 } });
      fireEvent.click(screen.getByTestId("order-submit"));
      await waitFor(() => expect(screen.getByTestId("order-confirmation")).toBeTruthy());
      expect(action.mock.calls[1][0].idempotencyKey).toBe(action.mock.calls[0][0].idempotencyKey);
    } finally {
      spyGet.mockRestore(); spySet.mockRestore(); spyRem.mockRestore();
    }
  });
});
