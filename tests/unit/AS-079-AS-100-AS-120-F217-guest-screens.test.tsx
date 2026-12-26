import { readFileSync } from "node:fs";
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, within, fireEvent, cleanup, waitFor } from "@testing-library/react";
import type { GuestCategory, GuestProduct } from "@/lib/guest/resolve";

const submit = vi.fn();
const request = vi.fn();
const getOrders = vi.fn();
vi.mock("@/app/m/[token]/actions", () => ({ submitOrderAction: (i: unknown) => submit(i), createServiceRequestAction: (i: unknown) => request(i) }));
vi.mock("@/lib/guest/device-orders-client", () => ({ fetchDeviceOrders: (i: unknown) => getOrders(i) }));
import { GuestMenuCart } from "@/components/guest/cart/guest-menu-cart";
import { openFirstCategory } from "./open-category-helper";

/** F217: spisak, Korpa, Moje, Konobar i Plati u odobrenom izgledu; sve dosadašnje ponašanje ostaje. */
const TOKEN = "t".repeat(22);
const cats: GuestCategory[] = [{ id: "c1", name: "Kafa", position: 1, image_url: null }];
const mk = (id: string, name: string, o: Partial<GuestProduct> = {}): GuestProduct => ({
  id, category_id: "c1", name, description: null, price: 1.5, is_unavailable: false, position: 1, ...o,
});
const prods = [
  mk("p1", "Espresso"),
  mk("p2", "Cappuccino", { description: "Sa pjenom", price: 2, position: 2 }),
  mk("p3", "Ledena kafa", { is_unavailable: true, position: 3 }),
];
const setup = (products = prods) =>
  render(<GuestMenuCart token={TOKEN} tableId="t1" tableName="Sto 7" categories={cats} products={products} />);
const openList = () => openFirstCategory();
const row = (name: string) => within(screen.getAllByTestId("guest-product").find((li) => li.textContent?.includes(name))!);
const click = (id: string) => fireEvent.click(screen.getByTestId(id));
const order = (status: string, rejectReason: string | null = null) => ({
  id: status, dailyNumber: 4, status, note: null, rejectReason, createdAt: "2026-12-26T12:05:00Z", tableName: "Sto 7",
  items: [{ name: "Espresso", price: 1.5, quantity: 2, note: "bez šećera" }], total: 3,
});

beforeEach(() => {
  window.localStorage.clear();
  submit.mockReset();
  request.mockReset();
  getOrders.mockReset().mockResolvedValue({ ok: true, orders: [] });
  window.history.replaceState(null, "");
});
afterEach(cleanup);

describe("F217 spisak kategorije", () => {
  it("test_AS_100_rows_show_name_price_and_description_only_when_there_is_one", () => {
    setup();
    openList();
    expect(row("Cappuccino").getByTestId("product-description")).toHaveTextContent("Sa pjenom");
    expect(row("Cappuccino").getByTestId("product-price")).toHaveTextContent("2,00 €");
    expect(row("Espresso").queryByTestId("product-description")).toBeNull();
  });

  it("test_AS_102_AS_103_after_adding_the_row_shows_quantity_control_that_updates_the_counter", () => {
    setup();
    openList();
    expect(row("Espresso").queryByTestId("product-qty")).toBeNull();
    fireEvent.click(row("Espresso").getByRole("button", { name: "Dodaj: Espresso" }));
    expect(row("Espresso").getByTestId("product-qty")).toHaveTextContent("1");
    expect(screen.getByTestId("cart-count")).toHaveTextContent("1");
    fireEvent.click(row("Espresso").getByRole("button", { name: "Povećaj količinu: Espresso" }));
    expect(screen.getByTestId("cart-count")).toHaveTextContent("2");
    expect(row("Cappuccino").queryByTestId("product-qty")).toBeNull();
  });

  it("test_AS_104_minus_at_one_in_the_list_removes_the_item_and_brings_back_add", () => {
    setup();
    openList();
    fireEvent.click(row("Espresso").getByTestId("product-add"));
    fireEvent.click(row("Espresso").getByTestId("product-decrease"));
    expect(screen.getByTestId("cart-count")).toHaveTextContent("0");
    expect(row("Espresso").getByTestId("product-add")).toHaveTextContent("Dodaj");
  });

  it("test_AS_103_quantity_control_stops_at_the_limit_of_20", () => {
    setup();
    openList();
    for (let i = 0; i < 20; i++) fireEvent.click(row("Espresso").getByTestId("product-add"));
    expect(row("Espresso").getByTestId("product-qty")).toHaveTextContent("20");
    expect(row("Espresso").getByTestId("product-add")).toBeDisabled();
  });

  it("test_AS_079_unavailable_product_is_labelled_and_has_no_control_even_if_already_in_cart", () => {
    window.localStorage.setItem("qr-cart:t1", JSON.stringify([{ productId: "p3", name: "Ledena kafa", price: 1.5, quantity: 2 }]));
    setup();
    openList();
    const gone = row("Ledena kafa");
    expect(gone.getByTestId("product-unavailable")).toHaveTextContent("Nije dostupno");
    expect(gone.queryByRole("button")).toBeNull();
    click("cart-button");
    expect(screen.getByTestId("cart-item-unavailable")).toBeInTheDocument();
  });
});

describe("F217 zajedničko zaglavlje ekrana", () => {
  it.each([
    ["cart-button", "cart-panel", "cart-close", "Korpa"],
    ["my-orders-button", "my-orders-panel", "my-orders-close", "Moje porudžbine"],
    ["tab-waiter", "waiter-panel", "waiter-close", "Pozovite konobara"],
    ["want-to-pay", "pay-panel", "pay-close", "Želim da platim"],
  ])("test_AS_202_AS_203_%s_screen_has_heading_and_back_button_without_top_decor", (tab, panel, close, title) => {
    setup();
    openList();
    click(tab);
    const screenEl = within(screen.getByTestId(panel));
    const heading = within(screenEl.getByTestId("guest-heading"));
    expect(heading.getByRole("heading")).toHaveTextContent(title);
    expect(screen.getByTestId(panel).querySelector('[data-decor="top"]')).toBeNull();
    fireEvent.click(heading.getByTestId(close));
    expect(screen.queryByTestId(panel)).toBeNull();
    // gost je i dalje u istoj kategoriji
    expect(screen.getByTestId("category-products")).toBeInTheDocument();
  });

  it("test_AS_202_category_list_uses_the_same_heading_and_hides_top_decor_by_css", () => {
    setup();
    openList();
    const list = screen.getByTestId("category-products");
    expect(list).toHaveClass("guest-subscreen");
    expect(within(within(list).getByTestId("guest-heading")).getByRole("heading", { level: 1 })).toHaveTextContent("Kafa");
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(/\.theme-guest:has\(\.guest-subscreen\)[^{]*\[data-decor="top"\]\s*\{\s*display:\s*none/);
  });
});

describe("F217 korpa", () => {
  it("test_AS_105_AS_106_cart_shows_table_items_notes_counter_and_total", () => {
    setup();
    openList();
    fireEvent.click(row("Espresso").getByTestId("product-add"));
    fireEvent.click(row("Cappuccino").getByTestId("product-add"));
    click("cart-button");
    expect(screen.getByTestId("cart-panel")).toHaveTextContent("Sto 7");
    const first = within(screen.getAllByTestId("cart-item")[0]);
    fireEvent.change(first.getByTestId("cart-item-note-input"), { target: { value: "x".repeat(250) } });
    expect(first.getByTestId("cart-item-note")).toHaveTextContent("x".repeat(200));
    expect(first.getByTestId("cart-item-note-counter")).toHaveTextContent("200/200");
    expect(screen.getByTestId("cart-total")).toHaveTextContent(/Ukupno\s*3,50\s€/);
  });

  it("test_AS_107_quantity_from_stored_cart_shows_in_the_list_after_reload", () => {
    window.localStorage.setItem("qr-cart:t1", JSON.stringify([{ productId: "p1", name: "Espresso", price: 1.5, quantity: 3 }]));
    setup();
    openList();
    expect(row("Espresso").getByTestId("product-qty")).toHaveTextContent("3");
  });

  it("test_AS_108_empty_cart_offers_the_way_back_and_no_submit", () => {
    setup();
    click("cart-button");
    expect(screen.queryByTestId("order-submit")).toBeNull();
    click("cart-back-to-menu");
    expect(screen.queryByTestId("cart-panel")).toBeNull();
    expect(submit).not.toHaveBeenCalled();
  });

  it("test_AS_109_AS_110_after_sending_the_list_offers_add_again", async () => {
    submit.mockResolvedValue({ ok: true, data: { id: "x", dailyNumber: 9 } });
    setup();
    openList();
    fireEvent.click(row("Espresso").getByTestId("product-add"));
    click("cart-button");
    click("order-submit");
    await waitFor(() => expect(screen.getByTestId("order-confirmation")).toHaveTextContent("#9"));
    click("order-done");
    expect(row("Espresso").queryByTestId("product-qty")).toBeNull();
    fireEvent.click(row("Espresso").getByTestId("product-add"));
    expect(screen.getByTestId("cart-count")).toHaveTextContent("1");
  });

  it("test_AS_120_rejected_unavailable_product_is_named_and_stays_in_cart", async () => {
    submit.mockResolvedValue({ ok: false, error: "product_unavailable", productName: "Espresso" });
    setup();
    openList();
    fireEvent.click(row("Espresso").getByTestId("product-add"));
    click("cart-button");
    click("order-submit");
    await waitFor(() => expect(screen.getByTestId("order-error")).toHaveTextContent("„Espresso“"));
    expect(screen.getAllByTestId("cart-item")).toHaveLength(1);
  });
});

describe("F217 Moje porudžbine", () => {
  it.each([
    ["pending", "Čeka potvrdu", "1"],
    ["accepted", "Prihvaćeno", "2"],
    ["preparing", "Priprema se", "3"],
    ["ready", "Spremno", "3"],
    ["served", "Posluženo", "4"],
  ])("test_AS_111_%s_order_shows_status_text_and_step", async (status, label, step) => {
    getOrders.mockResolvedValue({ ok: true, orders: [order(status)] });
    setup();
    click("my-orders-button");
    await waitFor(() => expect(screen.getByTestId("my-order-status")).toHaveTextContent(label));
    expect(screen.getByTestId("my-order-steps")).toHaveAttribute("data-step", step);
    expect(screen.getByTestId("my-order")).toHaveTextContent("13:05"); // vrijeme po Podgorici
    expect(screen.getByTestId("my-order-item")).toHaveTextContent("bez šećera");
  });

  it("test_AS_112_rejected_order_shows_reason_and_no_progress", async () => {
    getOrders.mockResolvedValue({ ok: true, orders: [order("rejected", "Nema kafe")] });
    setup();
    click("my-orders-button");
    await waitFor(() => expect(screen.getByTestId("my-order-reject")).toHaveTextContent("Razlog: Nema kafe"));
    expect(screen.getByTestId("my-order-status")).toHaveTextContent("Odbijeno");
    expect(screen.queryByTestId("my-order-steps")).toBeNull();
  });

  it("test_AS_113_only_this_device_is_asked_for_and_empty_state_leads_to_menu", async () => {
    setup();
    click("my-orders-button");
    await waitFor(() => expect(screen.getByTestId("my-orders-empty")).toBeInTheDocument());
    expect(getOrders.mock.calls[0][0].deviceToken).toBe(window.localStorage.getItem("qr-device-token"));
    click("my-orders-order");
    expect(screen.queryByTestId("my-orders-panel")).toBeNull();
  });
});

describe("F217 Konobar i Plati", () => {
  it("test_AS_114_waiter_screen_confirms_names_the_table_and_locks_the_button", async () => {
    request.mockResolvedValue({ ok: true });
    setup();
    click("tab-waiter");
    expect(screen.getByTestId("waiter-panel")).toHaveTextContent("Osoblje će odmah vidjeti poziv sa vašeg stola.");
    click("call-waiter");
    await waitFor(() => expect(screen.getByTestId("service-confirmation")).toHaveTextContent("Konobar je pozvan"));
    expect(screen.getByTestId("waiter-panel")).toHaveTextContent("Osoblje vidi da ga čeka Sto 7.");
    expect(screen.getByTestId("call-waiter")).toBeDisabled();
    expect(screen.getByTestId("call-waiter")).toHaveTextContent(/\((1:00|0:59)\)/);
  });

  it.each([
    ["pay-card", "pay_card", "kartica"],
    ["pay-cash", "pay_cash", "keš"],
  ])("test_AS_115_AS_118_%s_sends_request_without_amount_or_payment_fields", async (testId, kind, word) => {
    request.mockResolvedValue({ ok: true });
    setup();
    openList();
    fireEvent.click(row("Espresso").getByTestId("product-add"));
    click("want-to-pay");
    const panel = screen.getByTestId("pay-panel");
    expect(panel.textContent).not.toMatch(/€|\d+,\d{2}/);
    click(testId);
    await waitFor(() => expect(screen.getByTestId("service-confirmation")).toBeInTheDocument());
    expect(request.mock.calls[0][0].kind).toBe(kind);
    expect(panel).toHaveTextContent(`Plaćanje: ${word}.`);
    expect(panel.textContent).not.toMatch(/€|\d+,\d{2}/);
    expect(panel.querySelector("input, form, a[href]")).toBeNull();
    // ponovo otvoreno tokom pauze: dugmad zaključana, bez pitanja „Kako želite da platite?“ iznad potvrde
    await waitFor(() => expect(screen.getByTestId("want-to-pay")).toBeEnabled());
    click("want-to-pay");
    expect(screen.getByTestId("pay-card")).toBeDisabled();
    expect(screen.getByTestId("pay-cash")).toBeDisabled();
    expect(panel).not.toHaveTextContent("Izaberite način");
  });

  it("test_AS_115_failed_request_shows_error_and_keeps_both_choices", async () => {
    request.mockRejectedValue(new Error("net"));
    setup();
    click("want-to-pay");
    click("pay-card");
    await waitFor(() => expect(screen.getByTestId("service-error")).toHaveTextContent("Nema veze"));
    // F229: poruka se pojavi prije kraja tranzicije; dugmad se otključaju tek kad se slanje završi
    await waitFor(() => {
      expect(screen.getByTestId("pay-card")).toBeEnabled();
      expect(screen.getByTestId("pay-cash")).toBeEnabled();
    });
  });
});
