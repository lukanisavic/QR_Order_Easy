import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { ProductsManager, type ProductActions, type ProductItem } from "@/components/panel/products-manager";

const C1 = "11111111-1111-4111-8111-111111111111";
const acts = (): ProductActions => ({
  create: vi.fn().mockResolvedValue({ ok: true }),
  update: vi.fn().mockResolvedValue({ ok: true }),
  remove: vi.fn().mockResolvedValue({ ok: true }),
  setPrice: vi.fn().mockResolvedValue({ ok: true }),
  setHidden: vi.fn().mockResolvedValue({ ok: true }),
});
const P = (over: Partial<ProductItem> = {}): ProductItem => ({ id: "p1", categoryId: C1, name: "Kafa", description: null, price: 3.5, ...over });
const setup = (products: ProductItem[], a: ProductActions) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <ProductsManager categories={[{ id: C1, name: "Pića" }]} products={products} actions={a} />
    </NextIntlClientProvider>,
  );
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("quick price + hide UI", () => {
  it("test_AS_072_quick_price_edit_submits_new_price", async () => {
    const a = acts();
    setup([P()], a);
    fireEvent.click(screen.getByRole("button", { name: "Brza izmjena cijene za Kafa" }));
    const input = screen.getByLabelText("Nova cijena za Kafa");
    expect(input).toHaveValue("3,5");
    fireEvent.change(input, { target: { value: "4,20" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj cijenu za Kafa" }));
    await waitFor(() => expect(a.setPrice).toHaveBeenCalledWith({ id: "p1", price: "4,20" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Cijena je promijenjena."));
    expect(screen.queryByLabelText("Nova cijena za Kafa")).toBeNull();
  });
  it("test_AS_072_failure_invalid_quick_price_blocked_then_cancel", () => {
    const a = acts();
    setup([P()], a);
    fireEvent.click(screen.getByRole("button", { name: "Brza izmjena cijene za Kafa" }));
    fireEvent.change(screen.getByLabelText("Nova cijena za Kafa"), { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj cijenu za Kafa" }));
    expect(screen.getByTestId("product-quick-price-error")).toHaveTextContent("Cijena mora biti pozitivan broj");
    expect(a.setPrice).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Otkaži" }));
    expect(screen.getByTestId("product-price")).toHaveTextContent("3,50 €");
  });
  it("test_AS_072_failure_server_price_error_and_network_error", async () => {
    const a = acts();
    a.setPrice = vi.fn().mockResolvedValueOnce({ ok: false, error: "priceInvalid" }).mockRejectedValueOnce(new Error("net"));
    setup([P()], a);
    fireEvent.click(screen.getByRole("button", { name: "Brza izmjena cijene za Kafa" }));
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj cijenu za Kafa" }));
    expect(await screen.findByTestId("product-quick-price-error")).toBeInTheDocument();
    // Greška se prikaže dok je tranzicija još u toku (dugme onemogućeno); čekamo da se oslobodi, inače je klik izgubljen.
    await waitFor(() => expect(screen.getByRole("button", { name: "Sačuvaj cijenu za Kafa" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj cijenu za Kafa" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."));
  });
  it("test_AS_074_hide_visible_product_calls_setHidden_true", async () => {
    const a = acts();
    setup([P()], a);
    expect(screen.queryByTestId("product-hidden-badge")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sakrij proizvod Kafa" }));
    await waitFor(() => expect(a.setHidden).toHaveBeenCalledWith({ id: "p1", hidden: true }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Proizvod je sakriven od gostiju."));
  });
  it("test_AS_075_hidden_product_shows_badge_and_show_calls_setHidden_false", async () => {
    const a = acts();
    setup([P({ isHidden: true })], a);
    expect(screen.getByTestId("product-hidden-badge")).toHaveTextContent("Sakriven");
    fireEvent.click(screen.getByRole("button", { name: "Prikaži proizvod Kafa" }));
    await waitFor(() => expect(a.setHidden).toHaveBeenCalledWith({ id: "p1", hidden: false }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Proizvod je ponovo vidljiv gostima."));
  });
  it("test_AS_074_failure_hide_error_and_network_show_toast", async () => {
    const a = acts();
    a.setHidden = vi.fn().mockResolvedValueOnce({ ok: false, error: "forbidden" }).mockRejectedValueOnce(new Error("net"));
    setup([P()], a);
    fireEvent.click(screen.getByRole("button", { name: "Sakrij proizvod Kafa" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Nemate dozvolu za ovu radnju."));
    // Prvi ishod stiže dok je tranzicija još u toku (dugme onemogućeno); čekamo da se oslobodi, inače je sljedeći klik izgubljen.
    await waitFor(() => expect(screen.getByRole("button", { name: "Sakrij proizvod Kafa" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Sakrij proizvod Kafa" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."));
  });
});
