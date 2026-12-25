import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";

const m = vi.hoisted(() => ({
  upload: vi.fn(async () => ({ error: null })),
  confirm: vi.fn(async () => ({ ok: true, url: "u" })),
  compress: vi.fn(async () => ({ ok: true, blob: new Blob(["w"], { type: "image/webp" }) })),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ storage: { from: () => ({ upload: m.upload }) } }) }));
vi.mock("@/lib/menu/image-compress", () => ({ compressImage: m.compress }));
vi.mock("@/app/panel/kategorije/actions", () => ({ createCategoryAction: vi.fn(), deleteCategoryAction: vi.fn(), renameCategoryAction: vi.fn(), reorderCategoriesAction: vi.fn(), categoryProductCountAction: vi.fn() }));
vi.mock("@/app/panel/kategorije/image-action", () => ({ selectGalleryImageAction: vi.fn(), confirmCategoryImageAction: m.confirm }));

import { CategoriesPanel } from "@/components/panel/categories-panel";

afterEach(cleanup);

describe("AS-067 panel kategorija šalje sliku direktno u Storage", () => {
  it("test_AS_067_panel_uploads_to_storage_from_browser_and_server_gets_only_path", async () => {
    URL.createObjectURL = vi.fn(() => "blob:p");
    URL.revokeObjectURL = vi.fn();
    render(
      <NextIntlClientProvider locale="sr" messages={sr}>
        <CategoriesPanel categories={[{ id: "c1", name: "Pića", productCount: 0, imageUrl: null }]} venueId="v9" />
      </NextIntlClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Slika kategorije Pića" }));
    const input = (await screen.findByLabelText("Datoteka slike")) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
    fireEvent.click(await screen.findByRole("button", { name: "Sačuvaj sliku" }));
    await waitFor(() => expect(m.confirm).toHaveBeenCalled());
    const [path, blob, opts] = m.upload.mock.calls[0] as unknown as [string, Blob, { contentType: string; upsert: boolean }];
    expect(path).toMatch(/^v9\/categories\/c1-[0-9a-f-]{36}\.webp$/);
    expect(blob.type).toBe("image/webp");
    expect(opts).toEqual({ contentType: "image/webp", upsert: false });
    expect(m.confirm).toHaveBeenCalledWith({ categoryId: "c1", path });
  });
});
