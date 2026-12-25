// F215 (AS-205): QR na ekranu, PNG i PDF vode na /<naziv-lokala>/<kod> i ostaju čitljivi i sa dugim nazivom.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import jsQR from "jsqr";
import { NextIntlClientProvider } from "next-intl";
import { PDFArray, PDFDocument, PDFName, decodePDFRawStream } from "pdf-lib";
import { PNG } from "pngjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sr from "../../messages/sr.json";
import { QrPdfExport } from "@/components/panel/qr-pdf-export";
import { TableQr } from "@/components/panel/table-qr";
import { guestRewritePath } from "@/lib/guest/address";
import { decodeQrSvg } from "../helpers/svg-qr-raster";

const CODE = "AbC123xyz987QwErTy4567";
const VENUE = "Ćevabdžinica i kafić „Kod starog mosta“ na obali Neretve, Đurđevdan";
const EXPECTED = `https://qr.example.rs/cevabdzinica-i-kafic-kod-starog-mosta-na/${CODE}`;
const font = new Uint8Array(readFileSync("public/fonts/NotoSans-Regular.ttf"));

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://qr.example.rs"));
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const wrap = (n: React.ReactNode) => (
  <NextIntlClientProvider locale="sr" messages={sr}>
    {n}
  </NextIntlClientProvider>
);

/** Crni kvadrati prve strane PDF-a, iscrtani u piksele pa dekodirani kao sa štampe. */
async function decodePdfQr(bytes: Uint8Array): Promise<string | undefined> {
  const doc = await PDFDocument.load(bytes);
  const node = doc.getPage(0).node;
  const contents = doc.context.lookup(node.get(PDFName.of("Contents")));
  const refs = contents instanceof PDFArray ? contents.asArray() : [node.get(PDFName.of("Contents"))];
  const content = refs.map((r) => Buffer.from(decodePDFRawStream(doc.context.lookup(r as never) as never).decode()).toString("latin1")).join("\n");
  const squares = content.split(/\nQ\n?/).flatMap((blk) => {
    const m = /^q\n0 0 0 rg/.test(blk.trim()) && blk.match(/1 0 0 1 ([\d.]+) ([\d.]+) cm\n1 0 0 1 0 0 cm\n1 0 0 1 0 0 cm\n0 0 m\n0 ([\d.]+) l/);
    return m ? [{ x: +m[1], y: +m[2], w: +m[3] }] : [];
  });
  const scale = 4;
  const pad = 40;
  const minX = Math.min(...squares.map((s) => s.x));
  const maxY = Math.max(...squares.map((s) => s.y + s.w));
  const size = Math.ceil((Math.max(...squares.map((s) => s.x + s.w)) - minX) * scale) + 2 * pad;
  const px = new Uint8ClampedArray(size * size * 4).fill(255);
  for (const s of squares) {
    const x0 = Math.round((s.x - minX) * scale) + pad;
    const y0 = Math.round((maxY - s.y - s.w) * scale) + pad;
    const side = Math.round(s.w * scale);
    for (let y = y0; y < y0 + side; y++) for (let x = x0; x < x0 + side; x++) px.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
  }
  return jsQR(px, size, size)?.data;
}

describe("AS-205 QR kodovi sa nazivom lokala", () => {
  it("test_AS_085_on_screen_qr_and_link_use_the_venue_address", async () => {
    render(wrap(<TableQr token={CODE} name="Sto 1" venueName={VENUE} />));
    const src = (await screen.findByTestId("table-qr-img")).getAttribute("src")!;
    expect(decodeQrSvg(decodeURIComponent(src.slice(src.indexOf(",") + 1)))).toBe(EXPECTED);
    const link = screen.getByTestId("table-qr-url");
    expect(link).toHaveAttribute("href", EXPECTED);
    expect(link).toHaveTextContent(EXPECTED);
    expect(guestRewritePath(new URL(EXPECTED).pathname)).toBe(`/m/${CODE}`);
  });

  it("test_AS_089_downloaded_png_decodes_to_the_venue_address_of_that_table", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(wrap(<TableQr token={CODE} name="Sto 1" venueName={VENUE} />));
    fireEvent.click(await screen.findByTestId("table-qr-download"));
    await waitFor(() => expect(click).toHaveBeenCalled(), { timeout: 10000 });
    const href = (click.mock.contexts[0] as HTMLAnchorElement).href;
    const png = PNG.sync.read(Buffer.from(href.split(",")[1], "base64"));
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toBe(EXPECTED);
  });

  it("test_AS_205_downloaded_pdf_card_decodes_to_the_venue_address", async () => {
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => font.buffer.slice(font.byteOffset, font.byteOffset + font.byteLength) }));
    let blob: Blob | null = null;
    URL.createObjectURL = vi.fn((b: unknown) => ((blob = b as Blob), "blob:x"));
    URL.revokeObjectURL = vi.fn();
    render(wrap(<QrPdfExport tables={[{ name: "Sto 1", token: CODE }]} logoUrl={null} venueName={VENUE} />));
    fireEvent.click(screen.getByTestId("qr-pdf-download"));
    await waitFor(() => expect(blob).not.toBeNull(), { timeout: 10000 });
    expect(await decodePdfQr(new Uint8Array(await blob!.arrayBuffer()))).toBe(EXPECTED);
  });
});
