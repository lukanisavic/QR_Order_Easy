import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { CategoriesManager, type CategoryActions } from "@/components/panel/categories-manager";

const acts = (upload: CategoryActions["uploadImage"]): CategoryActions => ({
  create: vi.fn(),
  rename: vi.fn(),
  remove: vi.fn(),
  reorder: vi.fn(),
  uploadImage: upload,
});
const setup = (a: CategoryActions) =>
  render(
    <NextIntlClientProvider locale="sr" messages={sr}>
      <CategoriesManager categories={[{ id: "c1", name: "Pića", productCount: 0, imageUrl: null }]} actions={a} />
    </NextIntlClientProvider>,
  );
const pick = async (f: File) => {
  fireEvent.click(screen.getByRole("button", { name: "Slika kategorije Pića" }));
  const input = (await screen.findByLabelText("Datoteka slike")) as HTMLInputElement;
  fireEvent.change(input, { target: { files: [f] } });
};
beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Category image upload UI", () => {
  it("test_AS_067_valid_file_shows_preview_and_uploads", async () => {
    const up = vi.fn().mockResolvedValue({ ok: true, url: "u" });
    setup(acts(up));
    await pick(new File(["x"], "a.webp", { type: "image/webp" }));
    expect(await screen.findByTestId("category-image-preview")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj sliku" }));
    await waitFor(() => expect(up).toHaveBeenCalled());
    const fd = up.mock.calls[0][0] as FormData;
    expect(fd.get("categoryId")).toBe("c1");
    expect((fd.get("file") as File).name).toBe("a.webp");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Slika je sačuvana."));
  });
  it("test_AS_069_oversized_file_rejected_with_message_and_not_sent", async () => {
    const up = vi.fn();
    setup(acts(up));
    const big = new File(["x"], "b.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 5 * 1024 * 1024 + 1 });
    await pick(big);
    expect(await screen.findByTestId("category-image-error")).toHaveTextContent("Slika je veća od 5 MB.");
    expect(screen.queryByTestId("category-image-preview")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj sliku" }));
    expect(up).not.toHaveBeenCalled();
  });
  it("test_AS_069_unsupported_format_rejected_with_message", async () => {
    const up = vi.fn();
    setup(acts(up));
    await pick(new File(["x"], "a.gif", { type: "image/gif" }));
    expect(await screen.findByTestId("category-image-error")).toHaveTextContent("Dozvoljeni formati su JPG, PNG i WebP.");
    expect(up).not.toHaveBeenCalled();
  });
  it("test_AS_069_server_error_shown_and_network_failure_toasts", async () => {
    const up = vi.fn().mockResolvedValueOnce({ ok: false, error: "imageBadType" }).mockRejectedValueOnce(new Error("net"));
    setup(acts(up));
    await pick(new File(["x"], "a.png", { type: "image/png" }));
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj sliku" }));
    expect(await screen.findByTestId("category-image-error")).toHaveTextContent("Dozvoljeni formati");
    // Greška se prikaže dok je tranzicija još u toku (dugme onemogućeno); čekamo da se oslobodi, inače je klik izgubljen.
    await waitFor(() => expect(screen.getByRole("button", { name: "Sačuvaj sliku" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Sačuvaj sliku" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Došlo je do greške. Pokušajte ponovo."));
  });
});
