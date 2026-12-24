import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import jsQR from "jsqr";
import { NextIntlClientProvider } from "next-intl";
import { PNG } from "pngjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { TableQr } from "@/components/panel/table-qr";
import { qrPngDataUrl, qrPngFileName } from "@/lib/qr/qr";
import { tableUrl } from "@/lib/qr/token";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const wrap = (n: React.ReactNode) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    {n}
  </NextIntlClientProvider>
);

function decode(dataUrl: string): string | undefined {
  const png = PNG.sync.read(Buffer.from(dataUrl.split(",")[1], "base64"));
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
}

describe("QR PNG download", () => {
  it("test_AS_088_click_download_triggers_png_file_for_that_table", async () => {
    const spy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(wrap(<TableQr token="tok123" name="Sto 1" />));
    fireEvent.click(await screen.findByTestId("table-qr-download"));
    await waitFor(() => expect(spy).toHaveBeenCalled(), { timeout: 10000 });
    const clicked = spy.mock.contexts[0] as HTMLAnchorElement;
    expect(clicked.download).toBe("qr-sto-1.png");
    expect(clicked.href).toMatch(/^data:image\/png;base64,/);
  });
  it("test_AS_088_file_name_is_safe_png", () => {
    expect(qrPngFileName("Terasa / VIP!")).toBe("qr-terasa-vip.png");
    expect(qrPngFileName("???")).toBe("qr-sto.png");
  });
  it("test_AS_088_file_name_transliterates_serbian_letters", () => {
    expect(qrPngFileName("Šank 3")).toBe("qr-sank-3.png");
    expect(qrPngFileName("Đakovo")).toBe("qr-djakovo.png");
    expect(qrPngFileName("đurđevak")).toBe("qr-djurdjevak.png");
    expect(qrPngFileName("Čačak Ćuprija Žabljak")).toBe("qr-cacak-cuprija-zabljak.png");
    expect(qrPngFileName("Šank 3")).not.toContain("-ank");
  });
  it("test_AS_088_download_failure_shows_message", async () => {
    vi.resetModules();
    vi.doMock("@/lib/qr/qr", () => ({
      qrSvg: async () => "<svg/>",
      qrPngDataUrl: () => Promise.reject(new Error("x")),
      qrPngFileName: () => "x.png",
    }));
    const { TableQr: Q } = await import("@/components/panel/table-qr");
    render(wrap(<Q token="t" name="S" />));
    fireEvent.click(await screen.findByTestId("table-qr-download"));
    expect(await screen.findByText(sr.PanelTables.errors.downloadFailed)).toBeTruthy();
    vi.doUnmock("@/lib/qr/qr");
  });
  it("test_AS_089_png_decodes_to_the_table_url", async () => {
    const url = tableUrl("AbC123xyz987QwErTy4567", "https://qr.example.rs");
    expect(decode(await qrPngDataUrl(url))).toBe(url);
  });
  it("test_AS_089_different_tables_decode_to_different_urls", async () => {
    const a = tableUrl("tokenAAAAAAAAAAAAAAAAAA", "https://qr.example.rs");
    const b = tableUrl("tokenBBBBBBBBBBBBBBBBBB", "https://qr.example.rs");
    expect(decode(await qrPngDataUrl(a))).toBe(a);
    expect(decode(await qrPngDataUrl(b))).toBe(b);
  });
});
