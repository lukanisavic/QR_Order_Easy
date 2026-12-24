import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { ProductsManager, type ProductActions, type ProductCategory, type ProductItem } from "@/components/panel/products-manager";

const acts = (): ProductActions => ({
  create: vi.fn().mockResolvedValue({ ok: true }),
  update: vi.fn().mockResolvedValue({ ok: true }),
  remove: vi.fn().mockResolvedValue({ ok: true }),
  setPrice: vi.fn().mockResolvedValue({ ok: true }),
  setHidden: vi.fn().mockResolvedValue({ ok: true }),
});
const C1 = "11111111-1111-4111-8111-111111111111";
const C2 = "22222222-2222-4222-8222-222222222222";
const CATS: ProductCategory[] = [{ id: C1, name: "Pića" }, { id: C2, name: "Hrana" }];
const setup = (categories: ProductCategory[], products: ProductItem[], actions: ProductActions) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <ProductsManager categories={categories} products={products} actions={actions} />
    </NextIntlClientProvider>,
  );
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ProductsManager", () => {
  it("test_AS_070_empty_state_has_first_action_and_creates_product", async () => {
    const a = acts();
    setup(CATS, [], a);
    expect(screen.getByTestId("products-empty")).toHaveTextContent("Još nemate nijedan proizvod.");
    fireEvent.click(screen.getByRole("button", { name: "Dodaj prvi proizvod" }));
    fireEvent.change(await screen.findByLabelText("Naziv"), { target: { value: "Espreso" } });
    fireEvent.change(screen.getByLabelText("Opis (nije obavezan)"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Cijena (€)"), { target: { value: "1,80" } });
    fireEvent.change(screen.getByLabelText("Kategorija"), { target: { value: C2 } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.create).toHaveBeenCalledWith({ name: "Espreso", description: "", price: "1,80", categoryId: C2 }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });
  it("test_AS_071_failure_invalid_price_shows_field_error_and_does_not_call", async () => {
    const a = acts();
    setup(CATS, [], a);
    fireEvent.click(screen.getByRole("button", { name: "Dodaj prvi proizvod" }));
    fireEvent.change(await screen.findByLabelText("Naziv"), { target: { value: "X" } });
    for (const bad of ["0", "-2", "3,456", "abc", ""]) {
      fireEvent.change(screen.getByLabelText("Cijena (€)"), { target: { value: bad } });
      fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
      expect(await screen.findByTestId("product-price-error")).toHaveTextContent("Cijena mora biti pozitivan broj sa najviše dvije decimale");
    }
    expect(a.create).not.toHaveBeenCalled();
  });
  it("test_AS_070_failure_missing_name_and_category_show_errors", async () => {
    const a = acts();
    setup(CATS, [], a);
    fireEvent.click(screen.getByRole("button", { name: "Dodaj prvi proizvod" }));
    await screen.findByLabelText("Naziv");
    fireEvent.change(screen.getByLabelText("Kategorija"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(await screen.findByTestId("product-name-error")).toBeInTheDocument();
    expect(screen.getByTestId("product-category-error")).toBeInTheDocument();
    expect(a.create).not.toHaveBeenCalled();
  });
  it("test_AS_076_prices_shown_in_euro_format_grouped_by_category", () => {
    setup(CATS, [{ id: "p1", categoryId: C1, name: "Kafa", description: "Jaka", price: 3.5 }, { id: "p2", categoryId: C2, name: "Pizza", description: null, price: 8 }], acts());
    expect(screen.getAllByTestId("product-price").map((e) => e.textContent)).toEqual(["3,50 €", "8,00 €"]);
    expect(screen.getAllByTestId("products-category")).toHaveLength(2);
  });
  it("test_AS_070_edit_prefills_and_submits_update", async () => {
    const a = acts();
    setup(CATS, [{ id: "p1", categoryId: C1, name: "Kafa", description: "Jaka", price: 3.5 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Izmijeni proizvod Kafa" }));
    expect(await screen.findByLabelText("Cijena (€)")).toHaveValue("3,5");
    fireEvent.change(screen.getByLabelText("Cijena (€)"), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.update).toHaveBeenCalledWith({ id: "p1", name: "Kafa", description: "Jaka", price: "4", categoryId: C1 }));
  });
  it("test_AS_073_delete_requires_confirmation_then_calls_remove", async () => {
    const a = acts();
    setup(CATS, [{ id: "p1", categoryId: C1, name: "Kafa", description: null, price: 3.5 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši proizvod Kafa" }));
    expect(await screen.findByTestId("product-delete-dialog")).toHaveTextContent("Trajno obrisati proizvod „Kafa“");
    expect(a.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Da, obriši" }));
    await waitFor(() => expect(a.remove).toHaveBeenCalledWith({ id: "p1" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });
  it("test_AS_073_failure_server_and_network_errors_show_toast", async () => {
    const a = acts();
    a.remove = vi.fn().mockRejectedValue(new Error("net"));
    setup(CATS, [{ id: "p1", categoryId: C1, name: "Kafa", description: null, price: 3.5 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Obriši proizvod Kafa" }));
    fireEvent.click(await screen.findByRole("button", { name: "Da, obriši" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."));
  });
  it("test_AS_070_no_categories_state_points_to_categories", () => {
    setup([], [], acts());
    expect(screen.getByTestId("products-no-categories")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Idi na kategorije" })).toHaveAttribute("href", "/panel/kategorije");
  });
  it.each([
    ["nameRequired", "product-name-error"],
    ["nameTooLong", "product-name-error"],
    ["descriptionTooLong", "product-description-error"],
    ["priceInvalid", "product-price-error"],
    ["categoryRequired", "product-category-error"],
  ] as const)("test_AS_070_failure_server_error_%s_is_shown_next_to_field", async (error, testId) => {
    const a = acts();
    a.create = vi.fn().mockResolvedValue({ ok: false, error });
    setup(CATS, [], a);
    fireEvent.click(screen.getByRole("button", { name: "Dodaj prvi proizvod" }));
    fireEvent.change(await screen.findByLabelText("Naziv"), { target: { value: "X" } });
    fireEvent.change(screen.getByLabelText("Cijena (€)"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(await screen.findByTestId(testId)).toBeInTheDocument();
    expect(toast.error).not.toHaveBeenCalled();
  });
  it("test_AS_070_failure_forbidden_and_network_errors_show_toast_and_keep_dialog", async () => {
    // F155: nestabilan test (pad na CI pod opterećenjem). Uzrok: zadani waitFor/findBy rok od 1 s je prekratak kad je mašina
    // opterećena, a drugi klik se gubi ako tranzicija prvog još traje. Rokovi su duži, a drugi klik ide tek kad je prvi
    // ishod u potpunosti obrađen (dijalog otvoren, dugme "Sačuvaj" ponovo omogućeno).
    const slow = { timeout: 15_000 };
    const a = acts();
    a.create = vi.fn().mockResolvedValueOnce({ ok: false, error: "forbidden" }).mockRejectedValueOnce(new Error("net"));
    setup(CATS, [], a);
    fireEvent.click(screen.getByRole("button", { name: "Dodaj prvi proizvod" }));
    fireEvent.change(await screen.findByLabelText("Naziv", undefined, slow), { target: { value: "X" } });
    fireEvent.change(screen.getByLabelText("Cijena (€)"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.create).toHaveBeenCalledTimes(1), slow);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Nemate dozvolu za ovu radnju."), slow);
    expect(toast.error).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByRole("button", { name: "Sačuvaj" })).toBeEnabled(), slow);
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(a.create).toHaveBeenCalledTimes(2), slow);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."), slow);
    expect(screen.getByTestId("product-dialog")).toBeInTheDocument();
  }, 40_000);
  it("test_AS_070_list_with_add_button_and_empty_category_message_and_description", async () => {
    const a = acts();
    setup(CATS, [{ id: "p1", categoryId: C1, name: "Kafa", description: "Jaka", price: 3.5 }], a);
    expect(screen.getByText("Nema proizvoda u ovoj kategoriji.")).toBeInTheDocument();
    expect(screen.getByText("Jaka")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dodaj proizvod" }));
    expect(await screen.findByLabelText("Kategorija")).toHaveValue(C1);
  });
  it("test_AS_070_edit_failure_shows_toast_and_description_too_long_is_caught_client_side", async () => {
    const a = acts();
    a.update = vi.fn().mockResolvedValue({ ok: false, error: "notFound" });
    setup(CATS, [{ id: "p1", categoryId: C1, name: "Kafa", description: null, price: 3.5 }], a);
    fireEvent.click(screen.getByRole("button", { name: "Izmijeni proizvod Kafa" }));
    fireEvent.change(await screen.findByLabelText("Opis (nije obavezan)"), { target: { value: "a".repeat(1001) } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    expect(await screen.findByTestId("product-description-error")).toBeInTheDocument();
    expect(a.update).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Opis (nije obavezan)"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Proizvod ili kategorija više ne postoji."));
  });
});
