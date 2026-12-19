import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { GALLERY } from "@/lib/menu/gallery";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { CategoriesManager, type CategoryActions } from "@/components/panel/categories-manager";

const setup = (select: CategoryActions["selectGalleryImage"], imageUrl: string | null = null) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <CategoriesManager
        categories={[{ id: "c1", name: "Pića", productCount: 0, imageUrl }]}
        actions={{ create: vi.fn(), rename: vi.fn(), remove: vi.fn(), reorder: vi.fn(), uploadImage: vi.fn(), selectGalleryImage: select }}
      />
    </NextIntlClientProvider>,
  );
const open = () => fireEvent.click(screen.getByRole("button", { name: "Slika kategorije Pića" }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Galerija u dijalogu kategorije", () => {
  it("test_AS_068_dialog_lists_every_gallery_image_as_a_labelled_button", async () => {
    setup(vi.fn());
    open();
    for (const g of GALLERY) expect(await screen.findByRole("button", { name: `Izaberi sliku: ${g.label}` })).toBeTruthy();
  });

  it("test_AS_068_clicking_a_gallery_image_calls_action_with_category_and_key_then_closes", async () => {
    const sel = vi.fn().mockResolvedValue({ ok: true, url: "/galerija/kafa.webp" });
    setup(sel);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Izaberi sliku: Kafa" }));
    await waitFor(() => expect(sel).toHaveBeenCalledWith({ categoryId: "c1", key: "kafa" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Slika iz galerije je sačuvana."));
    await waitFor(() => expect(screen.queryByTestId("category-image-dialog")).toBeNull());
  });

  it("test_AS_068_current_gallery_image_is_marked_pressed", async () => {
    setup(vi.fn(), "/galerija/pivo.webp");
    open();
    expect((await screen.findByRole("button", { name: "Izaberi sliku: Pivo" })).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Izaberi sliku: Kafa" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("test_AS_068_failure_and_thrown_error_show_toast_and_keep_dialog_open", async () => {
    const sel = vi.fn().mockResolvedValueOnce({ ok: false, error: "forbidden" }).mockRejectedValueOnce(new Error("net"));
    setup(sel);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Izaberi sliku: Kafa" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Nemate dozvolu za ovu radnju."));
    // Prvi ishod stiže dok je tranzicija još u toku (dugme onemogućeno); čekamo da se oslobodi, inače je sljedeći klik izgubljen.
    await waitFor(() => expect(screen.getByRole("button", { name: "Izaberi sliku: Kafa" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Izaberi sliku: Kafa" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."));
    expect(screen.getByTestId("category-image-dialog")).toBeTruthy();
  });

  it("test_AS_068_gallery_hidden_when_action_not_provided", async () => {
    setup(undefined);
    open();
    await screen.findByTestId("category-image-dialog");
    expect(screen.queryByTestId("category-gallery")).toBeNull();
  });
});
