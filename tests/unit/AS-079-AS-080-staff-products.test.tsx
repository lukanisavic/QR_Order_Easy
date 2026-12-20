import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const h = vi.hoisted(() => ({
  fetchMenu: vi.fn(),
  action: vi.fn(),
  capture: vi.fn(),
  role: vi.fn(),
  toastOk: vi.fn(),
  toastErr: vi.fn(),
  serverClient: vi.fn(() => ({})),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: h.capture }));
vi.mock("sonner", () => ({ toast: { success: h.toastOk, error: h.toastErr } }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => h.serverClient() }));
vi.mock("@/lib/auth/venue-access.server", () => ({ requireRole: h.role }));
vi.mock("@/app/osoblje/actions", () => ({ setProductUnavailableAction: h.action }));
vi.mock("@/lib/staff/products-query", () => ({ fetchStaffMenu: h.fetchMenu }));

import { ProductsList } from "@/components/staff/products-list";
import { StaffProducts } from "@/components/staff/staff-products";
import type { StaffMenu } from "@/lib/staff/products-query";

const menu = (over: Partial<StaffMenu> = {}): StaffMenu => ({
  categories: [
    { id: "c1", name: "Pića", position: 1, created_at: "2026-12-01T10:00:00Z" },
    { id: "c2", name: "Hrana", position: 2, created_at: "2026-12-01T10:00:00Z" },
  ],
  products: [
    { id: "p1", category_id: "c1", name: "Sok", position: 1, is_unavailable: false },
    { id: "p2", category_id: "c1", name: "Čaj", position: 2, is_unavailable: true },
    { id: "p3", category_id: "c2", name: "Ćevapi", position: 1, is_unavailable: false },
  ],
  ...over,
});
const wrap = (initial: StaffMenu | null) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <ProductsList venueId="v1" initial={initial} />
  </NextIntlClientProvider>
);
const row = (id: string) => document.querySelector(`[data-product-id="${id}"]`) as HTMLElement;

beforeEach(() => {
  vi.clearAllMocks();
  h.fetchMenu.mockReset();
});
afterEach(cleanup);

describe("AS-079 AS-080 prikaz i prekidač", () => {
  it("test_AS_079_groups_by_category_and_shows_state_as_text", () => {
    render(wrap(menu()));
    expect(screen.getAllByTestId("products-category").map((e) => e.textContent)).toEqual(["Pića", "Hrana"]);
    expect(within(row("p1")).getByTestId("staff-product-state")).toHaveTextContent("Ima");
    expect(within(row("p2")).getByTestId("staff-product-state")).toHaveTextContent("Trenutno nema");
  });
  it("test_AS_079_marking_sends_explicit_true_updates_row_and_shows_success", async () => {
    h.action.mockResolvedValue({ ok: true, unavailable: true });
    render(wrap(menu()));
    fireEvent.click(within(row("p1")).getByTestId("staff-product-toggle"));
    expect(within(row("p1")).getByTestId("staff-product-state")).toHaveTextContent("Trenutno nema");
    await waitFor(() => expect(h.toastOk).toHaveBeenCalledWith(expect.stringContaining("trenutno nema")));
    expect(h.action).toHaveBeenCalledWith("p1", true);
  });
  it("test_AS_080_putting_back_sends_explicit_false", async () => {
    h.action.mockResolvedValue({ ok: true, unavailable: false });
    render(wrap(menu()));
    fireEvent.click(within(row("p2")).getByTestId("staff-product-toggle"));
    await waitFor(() => expect(h.toastOk).toHaveBeenCalledWith(expect.stringContaining("ponovo dostupan")));
    expect(h.action).toHaveBeenCalledWith("p2", false);
    expect(within(row("p2")).getByTestId("staff-product-state")).toHaveTextContent("Ima");
  });
  it("test_AS_079_failed_change_reverts_display_and_shows_translated_error", async () => {
    h.action.mockResolvedValue({ ok: false, error: "forbidden" });
    render(wrap(menu()));
    fireEvent.click(within(row("p1")).getByTestId("staff-product-toggle"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("Nemate pravo da mijenjate proizvode."));
    expect(within(row("p1")).getByTestId("staff-product-state")).toHaveTextContent("Ima");
  });
  it("test_AS_079_network_failure_reverts_reports_and_shows_network_message", async () => {
    h.action.mockRejectedValue(new Error("net"));
    render(wrap(menu()));
    fireEvent.click(within(row("p2")).getByTestId("staff-product-toggle"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith(expect.stringContaining("Nema veze")));
    expect(h.capture).toHaveBeenCalled();
    expect(within(row("p2")).getByTestId("staff-product-state")).toHaveTextContent("Trenutno nema");
  });
  it("test_AS_079_double_click_sends_only_one_change", async () => {
    let done: (v: unknown) => void = () => {};
    h.action.mockReturnValue(new Promise((r) => (done = r)));
    render(wrap(menu()));
    const btn = within(row("p1")).getByTestId("staff-product-toggle");
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(h.action).toHaveBeenCalledTimes(1);
    expect(btn).toBeDisabled();
    await act(async () => done({ ok: true, unavailable: true }));
    expect(btn).not.toBeDisabled();
  });
  it("test_AS_079_search_ignores_case_and_diacritics_and_shows_no_match_message", () => {
    render(wrap(menu()));
    fireEvent.change(screen.getByLabelText("Pretraži proizvode"), { target: { value: "CEVAPI" } });
    expect(screen.getAllByTestId("staff-product")).toHaveLength(1);
    expect(screen.getAllByTestId("products-category")).toHaveLength(1);
    fireEvent.change(screen.getByLabelText("Pretraži proizvode"), { target: { value: "nema-toga" } });
    expect(screen.getByTestId("products-no-match")).toBeInTheDocument();
  });
  it("test_AS_079_empty_menu_shows_empty_state_without_search", () => {
    render(wrap({ categories: [], products: [] }));
    expect(screen.getByTestId("products-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("products-search")).toBeNull();
  });
  it("test_AS_079_failed_first_load_shows_error_and_retry_loads_list", async () => {
    render(wrap(null));
    expect(screen.getByTestId("products-error")).toBeInTheDocument();
    h.fetchMenu.mockResolvedValueOnce(menu());
    fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovo" }));
    expect(screen.getByTestId("products-loading")).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByTestId("staff-product")).toHaveLength(3));
    expect(screen.queryByTestId("products-error")).toBeNull();
  });
  it("test_AS_079_failed_retry_keeps_error", async () => {
    h.fetchMenu.mockRejectedValueOnce(new Error("net"));
    render(wrap(null));
    fireEvent.click(screen.getByRole("button", { name: "Pokušaj ponovo" }));
    await waitFor(() => expect(h.capture).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByTestId("products-error")).toBeInTheDocument());
  });
  it("test_AS_079_reshown_screen_reloads_fresh_state", async () => {
    const shell = (mode: "visible" | "hidden") => (
      <NextIntlClientProvider locale="sr" messages={sr}>
        <Activity mode={mode}>
          <ProductsList venueId="v1" initial={menu()} />
        </Activity>
      </NextIntlClientProvider>
    );
    const { rerender } = render(shell("visible"));
    rerender(shell("hidden"));
    const fresh = menu();
    fresh.products[0] = { ...fresh.products[0]!, is_unavailable: true };
    h.fetchMenu.mockResolvedValueOnce(fresh);
    rerender(shell("visible"));
    await waitFor(() => expect(within(row("p1")).getByTestId("staff-product-state")).toHaveTextContent("Trenutno nema"));
  });
  it("test_AS_079_failed_reload_on_reshow_keeps_shown_list", async () => {
    const shell = (mode: "visible" | "hidden") => (
      <NextIntlClientProvider locale="sr" messages={sr}>
        <Activity mode={mode}>
          <ProductsList venueId="v1" initial={menu()} />
        </Activity>
      </NextIntlClientProvider>
    );
    const { rerender } = render(shell("visible"));
    rerender(shell("hidden"));
    h.fetchMenu.mockRejectedValueOnce(new Error("net"));
    rerender(shell("visible"));
    await waitFor(() => expect(h.capture).toHaveBeenCalled());
    expect(screen.getAllByTestId("staff-product")).toHaveLength(3);
  });
});

describe("AS-081 server komponenta", () => {
  it("test_AS_081_forbidden_role_renders_nothing_and_reads_nothing", async () => {
    h.role.mockResolvedValue({ kind: "denied" });
    expect(await StaffProducts()).toBeNull();
    expect(h.fetchMenu).not.toHaveBeenCalled();
  });
  it("test_AS_079_reads_only_own_venue", async () => {
    h.role.mockResolvedValue({ kind: "allowed", venueId: "venue-A" });
    h.fetchMenu.mockResolvedValue(menu());
    const el = await StaffProducts();
    expect(h.fetchMenu).toHaveBeenCalledWith({}, "venue-A");
    expect(el!.props).toMatchObject({ venueId: "venue-A" });
  });
  it("test_AS_079_read_failure_gives_null_initial_and_reports", async () => {
    h.role.mockResolvedValue({ kind: "allowed", venueId: "venue-A" });
    h.fetchMenu.mockRejectedValue(new Error("db"));
    const el = await StaffProducts();
    expect(el!.props.initial).toBeNull();
    expect(h.capture).toHaveBeenCalled();
  });
});
