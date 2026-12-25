// F200 (M9 scrutiny FU-7): upit statusa koji ne odgovara ne zamrzava prikaz bez napomene i ne gomila nove upite.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getOrders = vi.fn();
vi.mock("@/lib/guest/device-orders-client", () => ({
  fetchDeviceOrders: (i: unknown, signal: AbortSignal) =>
    Promise.race([getOrders(i), new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)))]),
}));
import { MyOrders, MY_ORDERS_POLL_MS, MY_ORDERS_TIMEOUT_MS } from "@/components/guest/my-orders";

const order = (status: string) => ({
  id: "a", dailyNumber: 1, status, note: null, rejectReason: null, createdAt: "", tableName: "Sto 1",
  items: [{ name: "Espresso", price: 1.5, quantity: 2, note: null }], total: 3,
});
const ok = (status: string) => ({ ok: true, orders: [order(status)] });
const hang = () => {
  let answer!: (v: unknown) => void;
  const promise = new Promise((r) => (answer = r));
  return { promise, answer };
};
const flush = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const mount = () => render(<MyOrders token={"t".repeat(22)} onClose={() => {}} onOrderMore={() => {}} />);
const status = () => screen.getByTestId("my-order-status").textContent;

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  getOrders.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("F200 poll statusa gosta", () => {
  it("test_AS_111_hung_poll_blocks_further_polls_then_shows_stale_hint_and_polling_resumes", async () => {
    const stuck = hang();
    getOrders.mockResolvedValueOnce(ok("pending")).mockReturnValueOnce(stuck.promise).mockResolvedValue(ok("ready"));
    mount();
    await flush();
    await flush(MY_ORDERS_POLL_MS); // ovaj poll visi
    await flush(MY_ORDERS_POLL_MS * 2);
    expect(getOrders).toHaveBeenCalledTimes(2); // nema preklapanja
    expect(screen.queryByTestId("my-orders-stale")).toBeNull();
    await flush(MY_ORDERS_TIMEOUT_MS - MY_ORDERS_POLL_MS * 2);
    expect(screen.getByTestId("my-orders-stale")).toBeInTheDocument();
    await flush(MY_ORDERS_POLL_MS);
    expect(status()).toBe("Spremno");
    expect(screen.queryByTestId("my-orders-stale")).toBeNull();
    // odgovor starog upita stigne na kraju: ne smije vratiti stariji status
    await act(async () => stuck.answer(ok("pending")));
    expect(status()).toBe("Spremno");
  });

  it("test_AS_111_slow_answer_within_the_timeout_still_applies", async () => {
    const slow = hang();
    getOrders.mockResolvedValueOnce(ok("pending")).mockReturnValueOnce(slow.promise).mockReturnValue(new Promise(() => {}));
    mount();
    await flush();
    await flush(MY_ORDERS_POLL_MS + MY_ORDERS_TIMEOUT_MS - 1);
    await act(async () => slow.answer(ok("ready")));
    expect(status()).toBe("Spremno");
    expect(screen.queryByTestId("my-orders-stale")).toBeNull();
  });

  it("test_AS_111_hung_first_load_ends_in_error_with_working_retry", async () => {
    getOrders.mockReturnValueOnce(new Promise(() => {})).mockResolvedValue(ok("pending"));
    mount();
    await flush(MY_ORDERS_TIMEOUT_MS - 1);
    expect(screen.getByTestId("my-orders-loading")).toBeInTheDocument();
    await flush(1);
    expect(screen.getByTestId("my-orders-error")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("my-orders-retry"));
    await flush();
    expect(status()).toBe("Čeka potvrdu");
  });
});
