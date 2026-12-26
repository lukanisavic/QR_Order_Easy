import { PDFArray, PDFDocument, PDFName, decodePDFRawStream } from "pdf-lib";

/**
 * Reads the real PDF bytes: decoded text strings (via the ToUnicode map) and
 * filled black squares (QR modules). Used by multiple PDF test suites so that
 * the same extraction logic proves both buildQrPdf and the UI pass-through.
 */
export async function inspectPdf(bytes: Uint8Array, pageIndex = 0): Promise<{ texts: string[]; squares: { x: number; y: number; w: number }[] }> {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(pageIndex);
  const raw = (ref: unknown) =>
    Buffer.from(decodePDFRawStream(doc.context.lookup(ref as never) as never).decode()).toString("latin1");
  const contents = doc.context.lookup(page.node.get(PDFName.of("Contents")));
  const content = (contents instanceof PDFArray
    ? contents.asArray()
    : [page.node.get(PDFName.of("Contents"))]
  )
    .map(raw)
    .join("\n");
  const fonts = doc.context.lookup(
    page.node.Resources()!.get(PDFName.of("Font")),
  ) as unknown as { entries(): [PDFName, unknown][] };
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
    if (tj)
      texts.push(
        tj[1]
          .match(/.{4}/g)!
          .map((c) => cmaps.get(curFont)?.get(c.toLowerCase()) ?? "?")
          .join(""),
      );
  }
  const squares: { x: number; y: number; w: number }[] = [];
  const blocks = content.split(/\nQ\n?/);
  for (const blk of blocks) {
    if (!/^q\n0 0 0 rg/.test(blk.trim()) || !/\nf$/.test(blk.trim())) continue;
    const m = blk.match(
      /1 0 0 1 ([\d.]+) ([\d.]+) cm\n1 0 0 1 0 0 cm\n1 0 0 1 0 0 cm\n0 0 m\n0 ([\d.]+) l/,
    );
    if (m) squares.push({ x: +m[1], y: +m[2], w: +m[3] });
  }
  return { texts, squares };
}

/** F227: slike nacrtane na stranici (svako `/Ime Do`), sa dimenzijama i bojom srednjeg piksela (RGB, 8 bita). */
export async function pdfImages(bytes: Uint8Array, pageIndex = 0): Promise<{ width: number; height: number; center: number[] }[]> {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(pageIndex);
  const stream = (ref: unknown) => doc.context.lookup(ref as never) as unknown as { dict: { get(n: PDFName): unknown } };
  const decode = (ref: unknown) => decodePDFRawStream(stream(ref) as never).decode();
  const contents = doc.context.lookup(page.node.get(PDFName.of("Contents")));
  const content = (contents instanceof PDFArray ? contents.asArray() : [page.node.get(PDFName.of("Contents"))])
    .map((ref) => Buffer.from(decode(ref)).toString("latin1"))
    .join("\n");
  const xobjects = doc.context.lookup(page.node.Resources()!.get(PDFName.of("XObject"))) as unknown as { get(n: PDFName): unknown } | undefined;
  return [...content.matchAll(/\/(\S+) Do/g)].map(([, name]) => {
    const ref = xobjects!.get(PDFName.of(name));
    const size = (key: string) => Number(String(stream(ref).dict.get(PDFName.of(key))));
    const width = size("Width");
    const height = size("Height");
    const at = (Math.floor(height / 2) * width + Math.floor(width / 2)) * 3;
    return { width, height, center: [...decode(ref).slice(at, at + 3)] };
  });
}
