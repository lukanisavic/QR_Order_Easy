import { act, cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const h = vi.hoisted(() => ({ fetchMenu: vi.fn(), action: vi.fn(), toastErr: vi.fn() }));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: h.toastErr } }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({}) }));
vi.mock("@/app/osoblje/actions", () => ({ setProductUnavailableAction: h.action }));
vi.mock("@/lib/staff/products-query", () => ({ fetchStaffMenu: h.fetchMenu }));

import { Activity } from "react";
import { ProductsList } from "@/components/staff/products-list";
import type { StaffMenu } from "@/lib/staff/products-query";

const menu = (unavailable: boolean, withP2 = true): StaffMenu => ({
  categories: [{ id: "c1", name: "Pića", position: 1, created_at: "2026-12-01T10:00:00Z" }],
  products: [
    { id: "p1", category_id: "c1", name: "Sok", position: 1, is_unavailable: unavailable },
    ...(withP2 ? [{ id: "p2", category_id: "c1", name: "Čaj", position: 2, is_unavailable: false }] : []),
  ],
});
const ui = (visible: boolean) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    <Activity mode={visible ? "visible" : "hidden"}>
      <ProductsList venueId="v1" initial={menu(false)} />
    </Activity>
  </NextIntlClientProvider>
);
const row = (id: string) => document.querySelector(`[data-product-id="${id}"]`) as HTMLElement;

beforeEach(() => {
  vi.clearAllMocks();
  h.fetchMenu.mockReset();
});
afterEach(cleanup);

describe("F061 ispravke: lista proizvoda poslije not_found i trka učitavanja", () => {
  it("test_AS_079_not_found_refreshes_list_so_removed_product_disappears", async () => {
    h.action.mockResolvedValue({ ok: false, error: "not_found" });
    h.fetchMenu.mockResolvedValue(menu(false, false)); // p2 je u međuvremenu sakriven; p1 ostaje
    h.fetchMenu.mockResolvedValue({ categories: menu(false).categories, products: [menu(false).products[0]] });
    render(ui(true));
    fireEvent.click(within(row("p2")).getByTestId("staff-product-toggle"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalledWith("Proizvod više ne postoji."));
    await waitFor(() => expect(h.fetchMenu).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(row("p2")).toBeNull());
    expect(row("p1")).not.toBeNull();
  });
  it("test_AS_079_other_errors_do_not_trigger_a_reload", async () => {
    h.action.mockResolvedValue({ ok: false, error: "forbidden" });
    render(ui(true));
    fireEvent.click(within(row("p1")).getByTestId("staff-product-toggle"));
    await waitFor(() => expect(h.toastErr).toHaveBeenCalled());
    expect(h.fetchMenu).not.toHaveBeenCalled();
  });
  it("test_AS_079_load_started_before_a_change_does_not_overwrite_the_newer_value", async () => {
    let resolveLoad!: (m: StaffMenu) => void;
    h.fetchMenu.mockReturnValue(new Promise<StaffMenu>((r) => (resolveLoad = r)));
    h.action.mockResolvedValue({ ok: true, unavailable: true });
    const { rerender } = render(ui(true));
    rerender(ui(false)); // sakriveno
    rerender(ui(true)); // ponovni prikaz: pokreće učitavanje (još traje)
    await waitFor(() => expect(h.fetchMenu).toHaveBeenCalledTimes(1));
    fireEvent.click(within(row("p1")).getByTestId("staff-product-toggle"));
    await waitFor(() => expect(h.action).toHaveBeenCalledWith("p1", true));
    await act(async () => {
      resolveLoad(menu(false)); // staro stanje sa servera, pročitano prije izmjene
    });
    expect(within(row("p1")).getByTestId("staff-product-state")).toHaveTextContent("Trenutno nema");
  });
  it("test_AS_079_load_started_after_the_change_is_trusted", async () => {
    h.action.mockResolvedValue({ ok: true, unavailable: true });
    const { rerender } = render(ui(true));
    fireEvent.click(within(row("p1")).getByTestId("staff-product-toggle"));
    await waitFor(() => expect(h.action).toHaveBeenCalled());
    h.fetchMenu.mockResolvedValue(menu(false)); // neko drugi ga je u međuvremenu vratio
    await act(async () => {});
    rerender(ui(false));
    rerender(ui(true));
    await waitFor(() => expect(within(row("p1")).getByTestId("staff-product-state")).toHaveTextContent("Ima"));
  });
});
