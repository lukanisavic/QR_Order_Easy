import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";

const getOrders = vi.fn();
vi.mock("@/lib/guest/device-orders-client", () => ({ fetchDeviceOrders: (i: unknown) => getOrders(i) }));
import { MyOrders, MY_ORDERS_POLL_MS } from "@/components/guest/my-orders";

const TOKEN = "t".repeat(22);
const order = (status: string) => ({
  id: "a", dailyNumber: 1, status, note: null, rejectReason: null, createdAt: "", tableName: "Sto 1",
  items: [{ name: "Espresso", price: 1.5, quantity: 2, note: null }], total: 3,
});
const flush = async (ms = 0) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

beforeEach(() => { vi.useFakeTimers(); window.localStorage.clear(); getOrders.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("F155 napomena da je status zastario", () => {
  it("test_AS_111_failed_poll_keeps_orders_and_shows_stale_hint_that_disappears_after_recovery", async () => {
    getOrders
      .mockResolvedValueOnce({ ok: true, orders: [order("pending")] })
      .mockResolvedValueOnce({ ok: false, error: "network" })
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValue({ ok: true, orders: [order("ready")] });
    render(<MyOrders token={TOKEN} onClose={() => {}} onOrderMore={() => {}} />);
    await flush();
    expect(screen.queryByTestId("my-orders-stale")).toBeNull();
    await flush(MY_ORDERS_POLL_MS); // poll vraća grešku
    expect(screen.getByTestId("my-orders-stale")).toHaveTextContent("Status se trenutno ne osvježava");
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Čeka potvrdu"); // posljednji podaci ostaju
    await flush(MY_ORDERS_POLL_MS); // poll baca izuzetak
    expect(screen.getByTestId("my-orders-stale")).toBeInTheDocument();
    await flush(MY_ORDERS_POLL_MS); // oporavak
    expect(screen.queryByTestId("my-orders-stale")).toBeNull();
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Spremno");
  });

  it("test_AS_111_successful_polls_never_show_stale_hint", async () => {
    getOrders.mockResolvedValue({ ok: true, orders: [order("pending")] });
    render(<MyOrders token={TOKEN} onClose={() => {}} onOrderMore={() => {}} />);
    await flush(MY_ORDERS_POLL_MS * 3);
    expect(screen.queryByTestId("my-orders-stale")).toBeNull();
  });
});
