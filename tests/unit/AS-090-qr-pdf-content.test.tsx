import { readFileSync } from "node:fs";
import { PDFArray, PDFDocument, PDFName, decodePDFRawStream } from "pdf-lib";
import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { buildQrPdf } from "@/lib/qr/pdf";

const font = new Uint8Array(readFileSync("public/fonts/NotoSans-Regular.ttf"));

/** Reads the real PDF bytes: decoded text strings (via the ToUnicode map) and filled black squares. */
async function inspect(bytes: Uint8Array, pageIndex = 0) {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(pageIndex);
  const raw = (ref: unknown) => Buffer.from(decodePDFRawStream(doc.context.lookup(ref as never) as never).decode()).toString("latin1");
  const contents = doc.context.lookup(page.node.get(PDFName.of("Contents")));
  const content = (contents instanceof PDFArray ? contents.asArray() : [page.node.get(PDFName.of("Contents"))]).map(raw).join("\n");
  const fonts = doc.context.lookup(page.node.Resources()!.get(PDFName.of("Font"))) as unknown as { entries(): [PDFName, unknown][] };
  const cmaps = new Map<string, Map<string, string>>();
  for (const [name, ref] of fonts.entries()) {
    const f = doc.context.lookup(ref as never) as unknown as { get(n: PDFName): unknown };
    const m = new Map<string, string>();
    for (const [, code, uni] of raw(f.get(PDFName.of("ToUnicode"))).matchAll(/<([0-9a-f]{4})>\s*<([0-9a-f]{4})>/gi)) {
      m.set(code.toLowerCase(), String.fromCharCode(parseInt(uni, 16)));
    }
    cmaps.set(String(name).slice(1), m);
  }
  const texts: string[] = [];
  let curFont = "";
  for (const line of content.split("\n")) {
    const tf = line.match(/^\/(\S+) [\d.]+ Tf$/);
    if (tf) curFont = tf[1];
    const tj = line.match(/^<([0-9a-fA-F]+)> Tj$/);
    if (tj) texts.push(tj[1].match(/.{4}/g)!.map((c) => cmaps.get(curFont)?.get(c.toLowerCase()) ?? "?").join(""));
  }
  const squares: { x: number; y: number; w: number }[] = [];
  const blocks = content.split(/\nQ\n?/);
  for (const blk of blocks) {
    if (!/^q\n0 0 0 rg/.test(blk.trim()) || !/\nf$/.test(blk.trim())) continue;
    const m = blk.match(/1 0 0 1 ([\d.]+) ([\d.]+) cm\n1 0 0 1 0 0 cm\n1 0 0 1 0 0 cm\n0 0 m\n0 ([\d.]+) l/);
    if (m) squares.push({ x: +m[1], y: +m[2], w: +m[3] });
  }
  return { texts, squares };
}

/** Rebuild the module grid from drawn squares; row 0 is the top of the page. */
function gridFromSquares(sq: { x: number; y: number; w: number }[], size: number): boolean[][] {
  const minX = Math.min(...sq.map((s) => s.x));
  const maxY = Math.max(...sq.map((s) => s.y));
  const mod = (Math.max(...sq.map((s) => s.x)) - minX) / (size - 1); // pitch: finder patterns touch both edges
  const g = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  for (const s of sq) {
    const col = Math.round((s.x - minX) / mod);
    const row = Math.round((maxY - s.y) / mod);
    g[row][col] = true;
  }
  return g;
}

describe("PDF content (real bytes)", () => {
  it("test_AS_090_pdf_qr_matches_spec_orientation_not_transposed", async () => {
    const url = "https://x.test/m/AbC123xyz";
    const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
    const size = qr.modules.size;
    const { squares } = await inspect(await buildQrPdf({ tables: [{ name: "Sto 1", url }], text: "T", fontBytes: font }));
    const g = gridFromSquares(squares, size);
    let transposedDiffers = false;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        expect(g[r][c], `module r${r} c${c}`).toBe(qr.modules.get(r, c) === 1);
        if (qr.modules.get(r, c) !== qr.modules.get(c, r)) transposedDiffers = true;
      }
    }
    // the sample must be asymmetric, otherwise this test could not detect a mirror image
    expect(transposedDiffers).toBe(true);
    expect(squares.length).toBe(qr.modules.data.reduce((a: number, v: number) => a + (v ? 1 : 0), 0));
  });

  it("test_AS_090_pdf_contains_table_names_per_card", async () => {
    const { texts } = await inspect(
      await buildQrPdf({ tables: [{ name: "Šank čćžđ", url: "https://x.test/m/a" }, { name: "Terasa 7", url: "https://x.test/m/b" }], text: "Skeniraj i poruči", fontBytes: font }),
    );
    expect(texts).toContain("Šank čćžđ");
    expect(texts).toContain("Terasa 7");
  });

  it("test_AS_091_custom_card_text_reaches_the_pdf_and_default_does_not", async () => {
    const { texts } = await inspect(
      await buildQrPdf({ tables: [{ name: "Sto 1", url: "https://x.test/m/a" }, { name: "Sto 2", url: "https://x.test/m/b" }], text: "Dobrodošli kod nas", fontBytes: font }),
    );
    expect(texts.filter((t) => t === "Dobrodošli kod nas")).toHaveLength(2);
    expect(texts).not.toContain("Skeniraj i poruči");
  });
});
