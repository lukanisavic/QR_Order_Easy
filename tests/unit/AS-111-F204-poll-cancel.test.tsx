// F204 (M9 scrutiny FU-C): upit statusa je običan GET koji se stvarno prekida, pa upit koji visi ne drži ništa iza sebe.
// Ovdje se zamjenjuje samo mrežni `fetch`, sve ostalo je pravi kod.
import { act, cleanup, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MyOrders, MY_ORDERS_POLL_MS, MY_ORDERS_TIMEOUT_MS } from "@/components/guest/my-orders";

const TOKEN = "t".repeat(22);
const order = (status: string) => ({
  id: "a", dailyNumber: 1, status, note: null, rejectReason: null, createdAt: "", tableName: "Sto 1",
  items: [{ name: "Espresso", price: 1.5, quantity: 2, note: null }], total: 3,
});
const ok = (status: string) => async () => Response.json({ ok: true, orders: [order(status)] });
/** Kao pravi fetch: nikad ne odgovori, a odbija se kad se signal prekine. */
const hang = (_url: string, init: RequestInit) =>
  new Promise<Response>((_, reject) => init.signal!.addEventListener("abort", () => reject(init.signal!.reason)));

const net = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const call = (i: number) => ({ url: net.mock.calls[i][0], init: net.mock.calls[i][1] });
const flush = async (ms = 0) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const ui = <MyOrders token={TOKEN} onClose={() => {}} onOrderMore={() => {}} />;

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  net.mockReset();
  vi.stubGlobal("fetch", net);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("F204 upit statusa se prekida", () => {
  it("test_AS_111_status_is_read_with_an_uncached_get_and_device_token_in_header_only", async () => {
    net.mockImplementation(ok("pending"));
    render(ui);
    await flush();
    const device = window.localStorage.getItem("qr-device-token")!;
    const { url, init } = call(0);
    expect(url).toBe(`/m/${TOKEN}/orders`);
    expect(url).not.toContain(device);
    expect(init.method ?? "GET").toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(new Headers(init.headers).get("x-device-token")).toBe(device);
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Čeka potvrdu");
  });

  it("test_AS_111_hung_status_request_is_aborted_and_polling_resumes", async () => {
    net.mockImplementationOnce(ok("pending")).mockImplementationOnce(hang).mockImplementation(ok("ready"));
    render(ui);
    await flush();
    await flush(MY_ORDERS_POLL_MS);
    const stuck = call(1).init.signal!;
    await flush(MY_ORDERS_TIMEOUT_MS - 1);
    expect(stuck.aborted).toBe(false);
    expect(net).toHaveBeenCalledTimes(2);
    await flush(1);
    expect(stuck.aborted).toBe(true);
    expect(screen.getByTestId("my-orders-stale")).toBeInTheDocument();
    await flush(MY_ORDERS_POLL_MS);
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Spremno");
    expect(screen.queryByTestId("my-orders-stale")).toBeNull();
  });

  it("test_AS_111_closing_the_list_cancels_the_pending_request", async () => {
    net.mockImplementation(hang);
    const { unmount } = render(ui);
    await flush();
    const signal = call(0).init.signal!;
    unmount();
    expect(signal.aborted).toBe(true);
    await flush(MY_ORDERS_TIMEOUT_MS * 2);
    expect(net).toHaveBeenCalledTimes(1);
  });

  it("test_AS_111_request_cancelled_by_a_remount_does_not_show_an_error", async () => {
    let first = true;
    net.mockImplementation((url, init) => {
      if (first) {
        first = false;
        return hang(url, init);
      }
      return new Promise((r) => setTimeout(() => r(Response.json({ ok: true, orders: [order("ready")] })), 500));
    });
    render(<StrictMode>{ui}</StrictMode>);
    await flush();
    expect(screen.queryByTestId("my-orders-error")).toBeNull();
    expect(screen.getByTestId("my-orders-loading")).toBeInTheDocument();
    await flush(500);
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Spremno");
  });

  it.each([
    ["server error page", () => new Response("<html>", { status: 500 })],
    ["not JSON", () => new Response("<html>")],
    ["no order list", () => Response.json({ ok: true })],
    ["refused read", () => Response.json({ ok: false, error: "unknown" })],
  ])("test_AS_111_bad_answer_keeps_shown_orders_with_stale_hint (%s)", async (_name, bad) => {
    net.mockImplementationOnce(ok("accepted")).mockImplementation(async () => bad());
    render(ui);
    await flush();
    await flush(MY_ORDERS_POLL_MS);
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Prihvaćeno");
    expect(screen.getByTestId("my-orders-stale")).toBeInTheDocument();
  });
});
