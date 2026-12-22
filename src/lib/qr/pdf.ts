import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont } from "pdf-lib";
import QRCode from "qrcode";
import { z } from "zod";

export const DEFAULT_CARD_TEXT = "Skeniraj i poruči";
export const CARD_TEXT_MAX = 60;
export const CARDS_PER_PAGE = 4;

/** Isti zod oblik koristi forma i generator; ključ greške je ključ prevoda. */
export const cardTextSchema = z.string().trim().min(1, "textRequired").max(CARD_TEXT_MAX, "textTooLong");
export type CardTextError = "textRequired" | "textTooLong";

export function parseCardText(input: unknown): { ok: true; data: string } | { ok: false; error: CardTextError } {
  const p = cardTextSchema.safeParse(input);
  if (p.success) return { ok: true, data: p.data };
  const msg = p.error.issues[0]?.message;
  return { ok: false, error: msg === "textTooLong" ? "textTooLong" : "textRequired" };
}

export type PdfTable = { name: string; url: string; isActive?: boolean };
export type PdfLogo = { bytes: Uint8Array };

export const A4 = { width: 595.28, height: 841.89 } as const;
const MARGIN = 28;
const GAP = 14;

export type CardPlan = { page: number; x: number; y: number; w: number; h: number; name: string; text: string; url: string };

/** Čista funkcija rasporeda: samo aktivni stolovi, 4 kartice (2x2) po A4 stranici. */
export function layoutCards(tables: PdfTable[], text: string): CardPlan[] {
  const w = (A4.width - 2 * MARGIN - GAP) / 2;
  const h = (A4.height - 2 * MARGIN - GAP) / 2;
  return tables
    .filter((t) => t.isActive !== false)
    .map((t, i) => {
      const slot = i % CARDS_PER_PAGE;
      const col = slot % 2;
      const row = Math.floor(slot / 2);
      return {
        page: Math.floor(i / CARDS_PER_PAGE),
        x: MARGIN + col * (w + GAP),
        y: A4.height - MARGIN - h - row * (h + GAP),
        w,
        h,
        name: t.name,
        text,
        url: t.url,
      };
    });
}

export function qrMatrix(url: string): { size: number; dark: (x: number, y: number) => boolean } {
  const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
  return { size: qr.modules.size, dark: (x, y) => qr.modules.get(y, x) === 1 };
}

function fit(font: PDFFont, s: string, max: number, width: number, min = 10): { s: string; size: number } {
  let size = max;
  while (size > min && font.widthOfTextAtSize(s, size) > width) size -= 1;
  let out = s;
  while (out.length > 1 && font.widthOfTextAtSize(out, size) > width) out = out.slice(0, -1);
  return { s: out === s ? s : `${out.trimEnd()}…`, size };
}

async function embedLogo(doc: PDFDocument, logo: PdfLogo, onFail?: () => void) {
  const b = logo.bytes;
  try {
    if (b[0] === 0x89 && b[1] === 0x50) return await doc.embedPng(b);
    if (b[0] === 0xff && b[1] === 0xd8) return await doc.embedJpg(b);
  } catch {
    /* logo je opcion; neispravan se preskače (ali pozivaoc se obavještava) */
  }
  onFail?.();
  return null;
}

export type BuildPdfInput = { tables: PdfTable[]; text: string; fontBytes: Uint8Array; logo?: PdfLogo | null; onLogoFailed?: () => void };

export async function buildQrPdf(input: BuildPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(input.fontBytes, { subset: true });
  const logo = input.logo ? await embedLogo(doc, input.logo, input.onLogoFailed) : null;
  const cards = layoutCards(input.tables, input.text);
  const pages = new Map<number, ReturnType<PDFDocument["addPage"]>>();
  const ink = rgb(0.1, 0.1, 0.1);
  for (const c of cards) {
    let page = pages.get(c.page);
    if (!page) {
      page = doc.addPage([A4.width, A4.height]);
      pages.set(c.page, page);
    }
    page.drawRectangle({ x: c.x, y: c.y, width: c.w, height: c.h, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.75 });
    const inner = c.w - 24;
    let top = c.y + c.h - 14;
    if (logo) {
      const s = Math.min(48 / logo.height, inner / logo.width);
      const lw = logo.width * s;
      const lh = logo.height * s;
      page.drawImage(logo, { x: c.x + (c.w - lw) / 2, y: top - lh, width: lw, height: lh });
      top -= lh + 10;
    }
    const name = fit(font, c.name, 26, inner);
    page.drawText(name.s, { x: c.x + (c.w - font.widthOfTextAtSize(name.s, name.size)) / 2, y: top - name.size, size: name.size, font, color: ink });
    top -= name.size + 10;
    const txt = fit(font, c.text, 16, inner);
    page.drawText(txt.s, { x: c.x + (c.w - font.widthOfTextAtSize(txt.s, txt.size)) / 2, y: top - txt.size, size: txt.size, font, color: ink });
    top -= txt.size + 12;
    const { size, dark } = qrMatrix(c.url);
    const quiet = 4;
    const avail = Math.min(c.w - 24, top - c.y - 12);
    const mod = avail / (size + 2 * quiet);
    const qx = c.x + (c.w - mod * size) / 2;
    const qy = c.y + (top - c.y - mod * size) / 2;
    for (let r = 0; r < size; r++) {
      for (let col = 0; col < size; col++) {
        if (dark(col, r)) page.drawRectangle({ x: qx + col * mod, y: qy + (size - 1 - r) * mod, width: mod + 0.2, height: mod + 0.2, color: rgb(0, 0, 0) });
      }
    }
  }
  if (doc.getPageCount() === 0) doc.addPage([A4.width, A4.height]);
  return doc.save();
}

export function qrPdfFileName(): string {
  return "qr-kodovi-stolova.pdf";
}
