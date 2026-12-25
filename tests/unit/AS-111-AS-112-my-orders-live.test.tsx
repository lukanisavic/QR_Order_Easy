import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";

const getOrders = vi.fn();
vi.mock("@/lib/guest/device-orders-client", () => ({ fetchDeviceOrders: (i: unknown) => getOrders(i) }));
import { MyOrders, MY_ORDERS_POLL_MS } from "@/components/guest/my-orders";

const TOKEN = "t".repeat(22);
const order = (status: string, rejectReason: string | null = null) => ({
  id: "a", dailyNumber: 1, status, note: null, rejectReason, createdAt: "", tableName: "Sto 1",
  items: [{ name: "Espresso", price: 1.5, quantity: 2, note: null }], total: 3,
});
const flush = async (ms = 0) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const setHidden = (v: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => v });
  document.dispatchEvent(new Event("visibilitychange"));
};

beforeEach(() => { vi.useFakeTimers(); window.localStorage.clear(); getOrders.mockReset(); setHidden(false); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("F048 status uživo", () => {
  it("test_AS_111_status_changes_without_reload_via_polling", async () => {
    getOrders
      .mockResolvedValueOnce({ ok: true, orders: [order("pending")] })
      .mockResolvedValue({ ok: true, orders: [order("preparing")] });
    render(<MyOrders token={TOKEN} onClose={() => {}} onOrderMore={() => {}} />);
    await flush();
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Čeka potvrdu");
    await flush(MY_ORDERS_POLL_MS);
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Priprema se");
    // nema treptanja skeletona tokom osvježavanja
    expect(screen.queryByTestId("my-orders-loading")).toBeNull();
  });

  it("test_AS_112_rejected_shows_status_and_reason_after_poll", async () => {
    getOrders
      .mockResolvedValueOnce({ ok: true, orders: [order("pending")] })
      .mockResolvedValue({ ok: true, orders: [order("rejected", "Nema više sastojaka")] });
    render(<MyOrders token={TOKEN} onClose={() => {}} onOrderMore={() => {}} />);
    await flush();
    expect(screen.queryByTestId("my-order-reject")).toBeNull();
    await flush(MY_ORDERS_POLL_MS);
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Odbijeno");
    expect(screen.getByTestId("my-order-reject")).toHaveTextContent("Nema više sastojaka");
  });

  it("test_AS_111_polling_pauses_when_tab_hidden_and_resumes", async () => {
    getOrders.mockResolvedValue({ ok: true, orders: [order("pending")] });
    render(<MyOrders token={TOKEN} onClose={() => {}} onOrderMore={() => {}} />);
    await flush();
    setHidden(true);
    const before = getOrders.mock.calls.length;
    await flush(MY_ORDERS_POLL_MS * 3);
    expect(getOrders.mock.calls.length).toBe(before);
    setHidden(false);
    await flush();
    expect(getOrders.mock.calls.length).toBe(before + 1);
    await flush(MY_ORDERS_POLL_MS);
    expect(getOrders.mock.calls.length).toBe(before + 2);
  });

  it("test_AS_111_failed_poll_keeps_last_data_and_stops_polling_on_unmount", async () => {
    getOrders.mockResolvedValueOnce({ ok: true, orders: [order("accepted")] }).mockRejectedValue(new Error("net"));
    const { unmount } = render(<MyOrders token={TOKEN} onClose={() => {}} onOrderMore={() => {}} />);
    await flush();
    await flush(MY_ORDERS_POLL_MS);
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Prihvaćeno");
    expect(screen.queryByTestId("my-orders-error")).toBeNull();
    unmount();
    const n = getOrders.mock.calls.length;
    await flush(MY_ORDERS_POLL_MS * 3);
    expect(getOrders.mock.calls.length).toBe(n);
  });
});
