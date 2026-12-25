import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";

const getOrders = vi.fn();
const submit = vi.fn();
vi.mock("@/lib/guest/device-orders-client", () => ({ fetchDeviceOrders: (i: unknown) => getOrders(i) }));
vi.mock("@/app/m/[token]/actions", () => ({
  submitOrderAction: (i: unknown) => submit(i),
}));
import { MyOrders } from "@/components/guest/my-orders";
import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import { openFirstCategory } from "./open-category-helper";

const TOKEN = "t".repeat(22);
const order = (id: string, n: number, status = "pending") => ({
  id, dailyNumber: n, status, note: null, rejectReason: null, createdAt: "", tableName: "Sto 1",
  items: [{ name: "Espresso", price: 1.5, quantity: 2, note: null }], total: 3,
});
beforeEach(() => { window.localStorage.clear(); getOrders.mockReset(); submit.mockReset(); });
afterEach(cleanup);

describe("F047 Moje porudžbine (UI)", () => {
  it("test_AS_113_shows_loading_then_only_returned_orders_and_sends_device_token", async () => {
    getOrders.mockResolvedValue({ ok: true, orders: [order("a", 1), order("b", 2, "rejected")] });
    render(<MyOrders token={TOKEN} onClose={() => {}} onOrderMore={() => {}} />);
    expect(screen.getByTestId("my-orders-loading")).toBeTruthy();
    await waitFor(() => expect(screen.getAllByTestId("my-order")).toHaveLength(2));
    const sent = getOrders.mock.calls[0][0];
    expect(sent.token).toBe(TOKEN);
    expect(sent.deviceToken).toBe(window.localStorage.getItem("qr-device-token"));
    expect(screen.getAllByTestId("my-order-status")[1]).toHaveTextContent("Odbijeno");
  });
  it("test_AS_113_empty_state_has_action_button", async () => {
    getOrders.mockResolvedValue({ ok: true, orders: [] });
    const onMore = vi.fn();
    render(<MyOrders token={TOKEN} onClose={() => {}} onOrderMore={onMore} />);
    await waitFor(() => expect(screen.getByTestId("my-orders-empty")).toBeTruthy());
    fireEvent.click(screen.getByTestId("my-orders-order"));
    expect(onMore).toHaveBeenCalled();
  });
  it("test_AS_113_error_state_and_retry", async () => {
    getOrders.mockRejectedValueOnce(new Error("net")).mockResolvedValueOnce({ ok: true, orders: [order("a", 1)] });
    render(<MyOrders token={TOKEN} onClose={() => {}} onOrderMore={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("my-orders-error")).toBeTruthy());
    fireEvent.click(screen.getByTestId("my-orders-retry"));
    await waitFor(() => expect(screen.getAllByTestId("my-order")).toHaveLength(1));
  });
  it("test_AS_113_server_error_result_shows_error", async () => {
    getOrders.mockResolvedValue({ ok: false, error: "unknown" });
    render(<MyOrders token={TOKEN} onClose={() => {}} onOrderMore={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("my-orders-error")).toBeTruthy());
  });
  it("test_AS_110_after_sending_guest_can_order_again_with_same_device_token", async () => {
    submit.mockResolvedValueOnce({ ok: true, data: { id: "x", dailyNumber: 1 } }).mockResolvedValueOnce({ ok: true, data: { id: "y", dailyNumber: 2 } });
    const U1 = "123e4567-e89b-42d3-a456-426614174001";
    render(<GuestMenuCart token={TOKEN} tableId="t1" categories={[{ id: "c1", name: "Pića", position: 1, image_url: null }]}
      products={[{ id: U1, category_id: "c1", name: "Espresso", description: null, price: 1.5, is_unavailable: false, position: 1 }]} />);
    const add = () => { openFirstCategory(); fireEvent.click(screen.getByTestId("product-add")); };
    add();
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-number")).toHaveTextContent("#1"));
    fireEvent.click(screen.getByTestId("order-done"));
    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");
    add();
    fireEvent.click(screen.getByTestId("cart-button"));
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(screen.getByTestId("order-number")).toHaveTextContent("#2"));
    expect(submit).toHaveBeenCalledTimes(2);
    expect(submit.mock.calls[0][0].deviceToken).toBe(submit.mock.calls[1][0].deviceToken);
  });
});
