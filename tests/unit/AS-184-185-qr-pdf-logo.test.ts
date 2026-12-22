import { readFileSync } from "node:fs";
import { PDFArray, PDFDocument, PDFName, decodePDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { inspectPdf } from "../helpers/pdf-inspect";
import { isOwnStorageLogoUrl, loadVenueLogo } from "@/lib/qr/logo";
import { buildQrPdf, layoutCards } from "@/lib/qr/pdf";

const font = new Uint8Array(readFileSync("public/fonts/NotoSans-Regular.ttf"));
const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
const SB = "https://abc.supabase.co";
const tables = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `Sto ${i + 1}`, url: `https://x.test/m/t${i}` }));

async function imageDraws(bytes: Uint8Array, pageIndex: number): Promise<number> {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPage(pageIndex);
  const c = doc.context.lookup(page.node.get(PDFName.of("Contents")));
  const refs = c instanceof PDFArray ? c.asArray() : [page.node.get(PDFName.of("Contents"))];
  const content = refs.map((r) => Buffer.from(decodePDFRawStream(doc.context.lookup(r as never) as never).decode()).toString("latin1")).join("\n");
  return (content.match(/\/\S+ Do/g) ?? []).length;
}

describe("AS-184 four cards per A4", () => {
  it("test_AS_184_layout_is_2x2_per_page_and_page_count_matches_tables", async () => {
    for (const [n, pages] of [[1, 1], [4, 1], [5, 2], [8, 2], [9, 3], [50, 13]] as const) {
      const cards = layoutCards(tables(n), "t");
      expect(Math.max(...cards.map((c) => c.page)) + 1).toBe(pages);
      for (let p = 0; p < pages; p++) expect(cards.filter((c) => c.page === p).length).toBe(Math.min(4, n - p * 4));
      const pdf = await PDFDocument.load(await buildQrPdf({ tables: tables(n), text: "t", fontBytes: font }));
      expect(pdf.getPageCount()).toBe(pages);
    }
  });
  it("test_AS_184_each_page_has_exactly_4_cards_with_own_names_and_scannable_qr_size", async () => {
    const bytes = await buildQrPdf({ tables: tables(6), text: "Skeniraj i poruči", fontBytes: font });
    const p0 = await inspectPdf(bytes, 0);
    expect(p0.texts.filter((t) => /^Sto \d$/.test(t))).toHaveLength(4);
    expect((await inspectPdf(bytes, 1)).texts.filter((t) => /^Sto \d$/.test(t))).toEqual(["Sto 5", "Sto 6"]);
    expect(Math.min(...p0.squares.map((s) => s.w))).toBeGreaterThan(2); // modul >= ~2pt (~0.7 mm) za skeniranje
  });
});

describe("AS-184 A4 size and inactive tables", () => {
  it("test_AS_184_every_page_is_a4_not_letter", async () => {
    const pdf = await PDFDocument.load(await buildQrPdf({ tables: tables(6), text: "t", fontBytes: font }));
    for (const page of pdf.getPages()) {
      const { width, height } = page.getSize();
      expect(width).toBeCloseTo(595.28, 1);
      expect(height).toBeCloseTo(841.89, 1);
    }
  });
  it("test_AS_184_inactive_tables_get_no_card_and_do_not_add_pages", async () => {
    const list = [...tables(4), { name: "Neaktivan", url: "https://x.test/m/off", isActive: false }];
    const bytes = await buildQrPdf({ tables: list, text: "t", fontBytes: font });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
    const texts = (await inspectPdf(bytes, 0)).texts;
    expect(texts.filter((t) => /^Sto \d$/.test(t))).toHaveLength(4);
    expect(texts).not.toContain("Neaktivan");
  });
});

describe("AS-185 venue logo on every card", () => {
  it("test_AS_185_logo_is_drawn_on_every_card_when_set", async () => {
    const bytes = await buildQrPdf({ tables: tables(6), text: "t", fontBytes: font, logo: { bytes: PNG } });
    expect(await imageDraws(bytes, 0)).toBe(4);
    expect(await imageDraws(bytes, 1)).toBe(2);
  });
  it("test_AS_185_no_logo_means_no_image_but_cards_still_print", async () => {
    const bytes = await buildQrPdf({ tables: tables(4), text: "t", fontBytes: font, logo: null });
    expect(await imageDraws(bytes, 0)).toBe(0);
    expect((await inspectPdf(bytes, 0)).texts.filter((t) => /^Sto/.test(t))).toHaveLength(4);
  });
  it("test_AS_185_unreadable_logo_is_skipped_and_cards_still_print", async () => {
    const bytes = await buildQrPdf({ tables: tables(4), text: "t", fontBytes: font, logo: { bytes: new Uint8Array([0x89, 0x50, 0, 0]) } });
    expect(await imageDraws(bytes, 0)).toBe(0);
    expect((await inspectPdf(bytes, 0)).texts.filter((t) => /^Sto/.test(t))).toHaveLength(4);
  });
  it("test_AS_185_logo_does_not_shrink_qr_below_scannable_size", async () => {
    const a = await inspectPdf(await buildQrPdf({ tables: tables(1), text: "t", fontBytes: font }));
    const b = await inspectPdf(await buildQrPdf({ tables: tables(1), text: "t", fontBytes: font, logo: { bytes: PNG } }));
    expect(Math.min(...b.squares.map((s) => s.w))).toBeGreaterThan(2);
    expect(b.squares.length).toBe(a.squares.length);
  });
});

describe("AS-185 logo loading only from own storage", () => {
  const ok = (b: Uint8Array) => (async () => new Response(b as BlobPart, { status: 200 })) as unknown as typeof fetch;
  it("test_AS_185_only_own_supabase_public_storage_urls_are_accepted", () => {
    expect(isOwnStorageLogoUrl(`${SB}/storage/v1/object/public/b/x.png`, SB)).toBe(true);
    expect(isOwnStorageLogoUrl("https://evil.test/storage/v1/object/public/b/x.png", SB)).toBe(false);
    expect(isOwnStorageLogoUrl(`${SB}/other/x.png`, SB)).toBe(false);
    expect(isOwnStorageLogoUrl("http://abc.supabase.co/storage/v1/object/public/b/x.png", SB)).toBe(false);
    expect(isOwnStorageLogoUrl("not a url", SB)).toBe(false);
    expect(isOwnStorageLogoUrl(`${SB}/storage/v1/object/public/b/x.png`, undefined)).toBe(false);
  });
  it("test_AS_185_foreign_url_is_never_fetched", async () => {
    let called = false;
    const f = (async () => { called = true; return new Response(PNG as BlobPart); }) as unknown as typeof fetch;
    expect(await loadVenueLogo("https://evil.test/x.png", { supabaseUrl: SB, fetchFn: f })).toBeNull();
    expect(called).toBe(false);
    expect(await loadVenueLogo(null, { supabaseUrl: SB, fetchFn: f })).toBeNull();
  });
  it("test_AS_185_png_loads_and_unreachable_or_bad_logo_gives_null", async () => {
    const url = `${SB}/storage/v1/object/public/b/x.png`;
    expect((await loadVenueLogo(url, { supabaseUrl: SB, fetchFn: ok(PNG) }))?.bytes.length).toBe(PNG.length);
    expect(await loadVenueLogo(url, { supabaseUrl: SB, fetchFn: (async () => new Response("", { status: 404 })) as unknown as typeof fetch })).toBeNull();
    expect(await loadVenueLogo(url, { supabaseUrl: SB, fetchFn: (async () => { throw new Error("net"); }) as unknown as typeof fetch })).toBeNull();
    expect(await loadVenueLogo(url, { supabaseUrl: SB, fetchFn: ok(new Uint8Array([1, 2, 3, 4])) })).toBeNull();
    expect(await loadVenueLogo(url, { supabaseUrl: SB, fetchFn: ok(new Uint8Array(0)) })).toBeNull();
  });
  it("test_AS_185_jpg_passes_and_webp_is_converted_or_skipped", async () => {
    const url = `${SB}/storage/v1/object/public/b/x`;
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]);
    expect((await loadVenueLogo(url, { supabaseUrl: SB, fetchFn: ok(jpg) }))?.bytes).toEqual(jpg);
    const webp = Uint8Array.from([..."RIFF"].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [..."WEBP"].map((c) => c.charCodeAt(0))));
    expect((await loadVenueLogo(url, { supabaseUrl: SB, fetchFn: ok(webp), convertWebp: async () => PNG }))?.bytes).toEqual(PNG);
    expect(await loadVenueLogo(url, { supabaseUrl: SB, fetchFn: ok(webp), convertWebp: async () => null })).toBeNull();
  });
});
