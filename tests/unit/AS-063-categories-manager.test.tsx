import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { CategoriesManager, type CategoryActions, type CategoryRow } from "@/components/panel/categories-manager";

const acts = (): CategoryActions => ({
  create: vi.fn().mockResolvedValue({ ok: true }),
  rename: vi.fn().mockResolvedValue({ ok: true }),
  remove: vi.fn().mockResolvedValue({ ok: true }),
  reorder: vi.fn().mockResolvedValue({ ok: true }),
});
const setup = (categories: CategoryRow[], actions: CategoryActions) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <CategoriesManager categories={categories} actions={actions} />
    </NextIntlClientProvider>,
  );
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CategoriesManager", () => {
  it("test_AS_063_empty_state_has_first_action_and_creates_category", async () => {
    const a = acts();
    setup([], a);
    expect(screen.getByTestId("categories-empty")).toHaveTextContent("Još nemate nijednu kategoriju.");
    fireEvent.click(screen.getByRole("button", { name: "Dodaj prvu kategoriju" }));
    fireEvent.change(await screen.findByLabelText("Naziv kategorije"), { target: { value: "Pića" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.create).toHaveBeenCalledWith({ name: "Pića" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });
  it("test_AS_063_failure_empty_name_shows_field_error_and_does_not_call", async () => {
    const a = acts();
    setup([], a);
    fireEvent.click(screen.getByRole("button", { name: "Dodaj prvu kategoriju" }));
    fireEvent.change(await screen.findByLabelText("Naziv kategorije"), { target: { value: "  " } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(await screen.findByTestId("category-name-error")).toHaveTextContent("Unesite naziv kategorije.");
    expect(a.create).not.toHaveBeenCalled();
  });
  it("test_AS_064_rename_prefills_and_submits_new_name", async () => {
    const a = acts();
    setup([{ id: "c1", name: "Pića", productCount: 2 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Izmijeni kategoriju Pića" }));
    const input = (await screen.findByLabelText("Naziv kategorije")) as HTMLInputElement;
    expect(input.value).toBe("Pića");
    fireEvent.change(input, { target: { value: "Napici" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.rename).toHaveBeenCalledWith({ id: "c1", name: "Napici" }));
  });
  it("test_AS_064_failure_server_error_shows_toast_and_network_failure_too", async () => {
    const a = acts();
    (a.rename as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error("net"));
    setup([{ id: "c1", name: "Pića", productCount: 0 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Izmijeni kategoriju Pića" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."));
  });
  it("test_AS_065_delete_with_products_confirmation_states_count_and_cancel_keeps", async () => {
    const a = acts();
    setup([{ id: "c1", name: "Pića", productCount: 3 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Pića" }));
    const dlg = await screen.findByTestId("category-delete-dialog");
    expect(dlg).toHaveTextContent("3 proizvoda");
    expect(a.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Otkaži" }));
    expect(a.remove).not.toHaveBeenCalled();
  });
  it("test_AS_181_dialog_states_product_count_and_confirm_deletes", async () => {
    const a = acts();
    setup([{ id: "c1", name: "Pića", productCount: 5 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Pića" }));
    expect(await screen.findByTestId("category-delete-dialog")).toHaveTextContent("5 proizvoda");
    fireEvent.click(screen.getByRole("button", { name: "Da, obriši" }));
    await waitFor(() => expect(a.remove).toHaveBeenCalledWith({ id: "c1" }));
  });
  it("test_AS_181_dialog_shows_fresh_count_read_on_open_not_stale_row_count", async () => {
    const a = acts();
    a.productCount = vi.fn().mockResolvedValue(7);
    setup([{ id: "c1", name: "Pića", productCount: 5 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Pića" }));
    await waitFor(() => expect(screen.getByTestId("category-delete-dialog")).toHaveTextContent("7 proizvoda"));
    expect(a.productCount).toHaveBeenCalledWith("c1");
    expect(screen.getByTestId("category-delete-dialog")).not.toHaveTextContent("5 proizvoda");
  });
  it("test_AS_181_failure_fresh_count_error_falls_back_to_row_count", async () => {
    const a = acts();
    a.productCount = vi.fn().mockRejectedValue(new Error("net"));
    setup([{ id: "c1", name: "Pića", productCount: 5 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Pića" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Da, obriši" })).toBeEnabled());
    expect(screen.getByTestId("category-delete-dialog")).toHaveTextContent("5 proizvoda");
  });
  it("test_AS_181_failure_fresh_count_fails_warns_that_row_count_may_be_stale", async () => {
    const a = acts();
    a.productCount = vi.fn().mockResolvedValue(null);
    setup([{ id: "c1", name: "Pića", productCount: 5 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Pića" }));
    expect(await screen.findByTestId("category-count-warning")).toHaveTextContent(sr.PanelCategories.countUnknown);
  });
  it("test_AS_181_no_warning_when_fresh_count_is_read", async () => {
    const a = acts();
    a.productCount = vi.fn().mockResolvedValue(3);
    setup([{ id: "c1", name: "Pića", productCount: 5 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Pića" }));
    await waitFor(() => expect(screen.getByTestId("category-delete-dialog")).toHaveTextContent("3 proizvoda"));
    expect(screen.queryByTestId("category-count-warning")).toBeNull();
  });
  it("test_AS_181_late_count_response_for_previous_row_is_ignored", async () => {
    const a = acts();
    const resolvers: Record<string, (n: number) => void> = {};
    a.productCount = vi.fn((id: string) => new Promise<number | null>((r) => (resolvers[id] = r)));
    setup(
      [
        { id: "c1", name: "Pića", productCount: 1 },
        { id: "c2", name: "Hrana", productCount: 2 },
      ],
      a,
    );
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Pića" }));
    await waitFor(() => expect(a.productCount).toHaveBeenCalledWith("c1"));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Hrana" }));
    await waitFor(() => expect(a.productCount).toHaveBeenCalledWith("c2"));
    resolvers.c2(9);
    await waitFor(() => expect(screen.getByTestId("category-delete-dialog")).toHaveTextContent("9 proizvoda"));
    resolvers.c1(77); // zakasnio odgovor za prethodni red
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId("category-delete-dialog")).toHaveTextContent("9 proizvoda");
    expect(screen.getByTestId("category-delete-dialog")).not.toHaveTextContent("77");
  });
  it("test_AS_181_confirm_is_disabled_until_fresh_count_loaded", async () => {
    const a = acts();
    let resolve!: (n: number) => void;
    a.productCount = vi.fn(() => new Promise<number | null>((r) => (resolve = r)));
    setup([{ id: "c1", name: "Pića", productCount: 5 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Pića" }));
    expect(await screen.findByRole("button", { name: "Da, obriši" })).toBeDisabled();
    resolve(2);
    await waitFor(() => expect(screen.getByRole("button", { name: "Da, obriši" })).toBeEnabled());
    expect(screen.getByTestId("category-delete-dialog")).toHaveTextContent("2 proizvoda");
  });
  it("test_AS_065_delete_confirmed_calls_action_even_without_products", async () => {
    const a = acts();
    setup([{ id: "c1", name: "Prazna", productCount: 0 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Prazna" }));
    expect(a.remove).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Da, obriši" }));
    await waitFor(() => expect(a.remove).toHaveBeenCalledWith({ id: "c1" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });
  it("test_AS_065_failure_delete_error_shows_toast", async () => {
    const a = acts();
    (a.remove as ReturnType<typeof vi.fn>).mockResolvedValueOnce({ ok: false, error: "forbidden" });
    setup([{ id: "c1", name: "Pića", productCount: 1 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši kategoriju Pića" }));
    fireEvent.click(await screen.findByRole("button", { name: "Da, obriši" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Nemate dozvolu za ovu radnju."));
  });
});

describe("CategoriesManager reorder", () => {
  const rows: CategoryRow[] = [
    { id: "a", name: "Pića", productCount: 0 },
    { id: "b", name: "Hrana", productCount: 0 },
  ];
  it("test_AS_066_move_buttons_call_reorder_with_new_order_and_toast", async () => {
    const a = acts();
    setup(rows, a);
    fireEvent.click(screen.getByRole("button", { name: "Pomjeri kategoriju Pića dolje" }));
    await waitFor(() => expect(a.reorder).toHaveBeenCalledWith({ ids: ["b", "a"] }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });
  it("test_AS_066_failure_first_up_and_last_down_disabled_and_error_toast", async () => {
    const a = acts();
    (a.reorder as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false, error: "forbidden" });
    setup(rows, a);
    expect(screen.getByRole("button", { name: "Pomjeri kategoriju Pića gore" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Pomjeri kategoriju Hrana dolje" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Pomjeri kategoriju Hrana gore" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });
});
