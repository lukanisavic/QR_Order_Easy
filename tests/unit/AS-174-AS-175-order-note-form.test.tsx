import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor, within } from "@testing-library/react";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";
import { clearAttemptKey } from "@/lib/guest/order";

const action = vi.fn();
vi.mock("@/lib/guest/device-orders-client", () => ({ fetchDeviceOrders: vi.fn().mockResolvedValue({ ok: true, orders: [] }) }));
vi.mock("@/app/m/[token]/actions", () => ({
  submitOrderAction: (i: unknown) => action(i),
}));
import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import { openFirstCategory } from "./open-category-helper";

const U1 = "123e4567-e89b-42d3-a456-426614174001";
const cats: GuestCategory[] = [{ id: "c1", name: "Pića", position: 1, image_url: null }];
const prods: GuestProduct[] = [{ id: U1, category_id: "c1", name: "Espresso", description: null, price: 1.5, is_unavailable: false, position: 1 }];
const ui = () => <GuestMenuCart token={"t".repeat(22)} tableId="t1" categories={cats} products={prods} />;
const setup = () => { render(ui()); openFirstCategory(); fireEvent.click(screen.getByTestId("product-add")); fireEvent.click(screen.getByTestId("cart-button")); };
const input = () => screen.getByTestId("order-note-input") as HTMLInputElement;
const type = (v: string) => fireEvent.change(input(), { target: { value: v } });

beforeEach(() => { window.localStorage.clear(); action.mockReset(); clearAttemptKey("t1"); });
afterEach(() => { vi.restoreAllMocks(); cleanup(); });

describe("AS-174 opšta napomena porudžbine u korpi", () => {
  it("test_AS_174_exactly_200_chars_kept_and_201_cut_with_clear_counter", () => {
    setup();
    type("a".repeat(200));
    expect(input().value).toHaveLength(200);
    expect(screen.getByTestId("order-note-counter")).toHaveTextContent("200/200");
    type("a".repeat(201));
    expect(input().value).toHaveLength(200);
    type("abc");
    expect(screen.getByTestId("order-note-counter")).toHaveTextContent("3/200");
  });

  it("test_AS_174_diacritics_and_emoji_count_one_character_each_like_the_database", () => {
    setup();
    type("č".repeat(200));
    expect(Array.from(input().value)).toHaveLength(200);
    type("😀".repeat(200));
    expect(Array.from(input().value)).toHaveLength(200);
    expect(screen.getByTestId("order-note-counter")).toHaveTextContent("200/200");
    type("😀".repeat(260));
    expect(Array.from(input().value)).toHaveLength(200);
  });

  it("test_AS_174_note_is_sent_trimmed_and_whitespace_only_means_no_note", async () => {
    action.mockResolvedValue({ ok: true, data: { id: "x", dailyNumber: 1 } });
    setup();
    type("  za terasu  ");
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(action.mock.calls[0][0].note).toBe("za terasu");
    await screen.findByTestId("order-confirmation");
    cleanup(); window.localStorage.clear(); action.mockClear(); clearAttemptKey("t1");
    setup();
    type("    ");
    fireEvent.click(screen.getByTestId("order-submit"));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
    expect(action.mock.calls[0][0].note).toBeUndefined();
  });

  it("test_AS_174_note_stays_in_field_when_send_fails_and_is_cleared_after_success", async () => {
    action.mockResolvedValueOnce({ ok: false, error: "network" });
    setup();
    type("bez leda");
    fireEvent.click(screen.getByTestId("order-submit"));
    await screen.findByTestId("order-error");
    expect(input().value).toBe("bez leda");
    // F163: ponovno slanje tek kad je tranzicija neuspjelog slanja završena (dugme je do tada onemogućeno i klik se gubi)
    await waitFor(() => expect(screen.getByTestId("order-submit")).toBeEnabled());
    action.mockResolvedValueOnce({ ok: true, data: { id: "x", dailyNumber: 2 } });
    fireEvent.click(screen.getByTestId("order-submit"));
    await screen.findByTestId("order-confirmation");
    expect(window.localStorage.getItem("qr-order-note:t1")).toBeNull();
    cleanup(); setup();
    expect(input().value).toBe("");
    expect(within(screen.getByTestId("order-note-counter")).queryByText("0/200") ?? screen.getByTestId("order-note-counter")).toHaveTextContent("0/200");
  });

  it("test_AS_174_over_long_stored_note_is_cut_on_load", () => {
    window.localStorage.setItem("qr-order-note:t1", "x".repeat(300));
    setup();
    expect(input().value).toHaveLength(200);
  });
});
